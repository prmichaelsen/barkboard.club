// Notification fan-out — writes user_notifications rows and sends rate-limited email.
// Called synchronously (fire-and-forget via .catch) after primary DB writes.
//
// Three event kinds with fan-out:
//   bark-buddy-checkin     → notify owners of mutual sniff friends
//   park-condition-change  → notify users who favorited the park
//   sniff-received         → notify target dog's owner (no email)

export interface FanoutEnv {
  BARK_DB: D1Database
  MANDRILL_API_KEY?: string
}

// ── Internal helpers ─────────────────────────────────────────────────────────

async function sendMandrillEmail(
  apiKey: string,
  to: string,
  subject: string,
  html: string,
): Promise<void> {
  const res = await fetch('https://mandrillapp.com/api/1.0/messages/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      key: apiKey,
      message: {
        html,
        subject,
        from_email: 'noreply@barkboard.club',
        from_name: 'barkboard',
        to: [{ email: to, type: 'to' }],
        important: false,
        track_opens: true,
        track_clicks: true,
        auto_text: true,
      },
    }),
  })
  if (!res.ok) {
    const body = await res.text()
    console.error('[bark][notifications] Mandrill error:', res.status, body)
  }
}

/**
 * Rate-limit: one email per user per kind per 30-minute window.
 * First event in window: send immediately, open window.
 * Subsequent events in window: increment count, suppress.
 * First event after window expires: send (digest if prior window count > 1), reset.
 */
async function checkAndUpdateRateLimit(
  db: D1Database,
  userId: string,
  kind: string,
): Promise<{ shouldSend: boolean; isDigest: boolean }> {
  const thirtyMinMs = 30 * 60 * 1000
  const now = Date.now()

  const row = await db
    .prepare(
      'SELECT window_start, event_count FROM notification_rate_limit WHERE user_id = ? AND kind = ?',
    )
    .bind(userId, kind)
    .first<{ window_start: number; event_count: number }>()

  if (!row) {
    await db
      .prepare(
        'INSERT INTO notification_rate_limit (user_id, kind, window_start, event_count) VALUES (?, ?, ?, 1)',
      )
      .bind(userId, kind, now)
      .run()
    return { shouldSend: true, isDigest: false }
  }

  if (now - row.window_start < thirtyMinMs) {
    // Within window — suppress, increment count
    await db
      .prepare(
        'UPDATE notification_rate_limit SET event_count = event_count + 1 WHERE user_id = ? AND kind = ?',
      )
      .bind(userId, kind)
      .run()
    return { shouldSend: false, isDigest: false }
  }

  // Window elapsed — send (possibly digest), reset
  const isDigest = row.event_count > 1
  await db
    .prepare(
      'UPDATE notification_rate_limit SET window_start = ?, event_count = 1 WHERE user_id = ? AND kind = ?',
    )
    .bind(now, userId, kind)
    .run()
  return { shouldSend: true, isDigest }
}

async function writeNotification(
  db: D1Database,
  userId: string,
  kind: string,
  payload: Record<string, unknown> & { text: string },
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO user_notifications (id, user_id, kind, payload_json, created_at)
       VALUES (lower(hex(randomblob(16))), ?, ?, ?, ?)`,
    )
    .bind(userId, kind, JSON.stringify(payload), Date.now())
    .run()
}

// ── Public fan-out functions ─────────────────────────────────────────────────

/**
 * Notify the owners of a dog's mutual sniff friends when that dog checks in.
 * One notification per unique friend-owner (excluding the checker themselves).
 * Email: rate-limited, opt-in via email_buddy_checkins column.
 */
export async function notifyBuddyCheckin(
  env: FanoutEnv,
  opts: {
    checkerUserId: string
    dogId: string
    dogName: string
    checkinId: string
    parkId: string
    parkName: string
  },
): Promise<void> {
  const db = env.BARK_DB
  const { checkerUserId, dogId, dogName, checkinId, parkId, parkName } = opts

  // owner_a_id / owner_b_id are pre-joined on sniff rows (FR10 owner-linking migration)
  const friends = await db
    .prepare(
      `SELECT
         CASE WHEN dog_a_id = ? THEN owner_b_id ELSE owner_a_id END AS friend_owner_id
       FROM sniffs
       WHERE status = 'mutual'
         AND (dog_a_id = ? OR dog_b_id = ?)`,
    )
    .bind(dogId, dogId, dogId)
    .all<{ friend_owner_id: string | null }>()

  const ownerIds = new Set<string>(
    friends.results
      .map(r => r.friend_owner_id)
      .filter((id): id is string => id !== null && id !== checkerUserId),
  )
  if (ownerIds.size === 0) return

  const text = `${dogName} checked in at ${parkName}`
  const payload = { park_id: parkId, dog_id: dogId, checkin_id: checkinId, text }

  for (const ownerId of ownerIds) {
    await writeNotification(db, ownerId, 'bark-buddy-checkin', payload)

    if (!env.MANDRILL_API_KEY) continue

    const userRow = await db
      .prepare('SELECT "email", email_buddy_checkins FROM "user" WHERE "id" = ?')
      .bind(ownerId)
      .first<{ email: string; email_buddy_checkins: number }>()
    if (!userRow || !userRow.email_buddy_checkins) continue

    const { shouldSend, isDigest } = await checkAndUpdateRateLimit(db, ownerId, 'bark-buddy-checkin')
    if (!shouldSend) continue

    const subject = isDigest
      ? '[bark] your bark buddies have been at the park'
      : `[bark] ${dogName} just checked in at ${parkName}`

    const html = isDigest
      ? `<div style="font-family:sans-serif;max-width:480px;padding:24px">
           <p style="font-size:36px;margin:0 0 12px">🐾</p>
           <p style="font-size:15px;color:#333">Your bark buddies have been visiting the dog park.
             <a href="https://barkboard.club/parks/${parkId}" style="color:#d97706">See who's there</a>.
           </p>
         </div>`
      : `<div style="font-family:sans-serif;max-width:480px;padding:24px">
           <p style="font-size:36px;margin:0 0 12px">🐾</p>
           <p style="font-size:15px;color:#333">${dogName} just checked in at
             <a href="https://barkboard.club/parks/${parkId}" style="color:#d97706">${parkName}</a>!
           </p>
         </div>`

    await sendMandrillEmail(env.MANDRILL_API_KEY, userRow.email, subject, html)
  }
}

/**
 * Notify users who favorited a park when a condition is added or cleared.
 * Excludes the reporter/clearer (they already know).
 * Email: rate-limited, opt-in via email_park_conditions column.
 */
export async function notifyConditionChange(
  env: FanoutEnv,
  opts: {
    actorUserId: string
    parkId: string
    parkName: string
    conditionKind: string
    action: 'added' | 'cleared'
  },
): Promise<void> {
  const db = env.BARK_DB
  const { actorUserId, parkId, parkName, conditionKind, action } = opts

  const favorites = await db
    .prepare('SELECT user_id FROM user_park_favorites WHERE park_id = ?')
    .bind(parkId)
    .all<{ user_id: string }>()

  if (favorites.results.length === 0) return

  const conditionLabel = conditionKind.replace(/_/g, ' ')
  const text = action === 'added'
    ? `${conditionLabel} reported at ${parkName}`
    : `${conditionLabel} cleared at ${parkName}`
  const payload = { park_id: parkId, condition_kind: conditionKind, action, text }

  for (const { user_id } of favorites.results) {
    if (user_id === actorUserId) continue

    await writeNotification(db, user_id, 'park-condition-change', payload)

    if (!env.MANDRILL_API_KEY) continue

    const userRow = await db
      .prepare('SELECT "email", email_park_conditions FROM "user" WHERE "id" = ?')
      .bind(user_id)
      .first<{ email: string; email_park_conditions: number }>()
    if (!userRow || !userRow.email_park_conditions) continue

    const { shouldSend, isDigest } = await checkAndUpdateRateLimit(db, user_id, 'park-condition-change')
    if (!shouldSend) continue

    const subject = `[bark] ${parkName} condition update`

    const html = isDigest
      ? `<div style="font-family:sans-serif;max-width:480px;padding:24px">
           <p style="font-size:36px;margin:0 0 12px">🐾</p>
           <p style="font-size:15px;color:#333">Multiple conditions at
             <a href="https://barkboard.club/parks/${parkId}" style="color:#d97706">${parkName}</a>
             have been updated recently.
           </p>
         </div>`
      : `<div style="font-family:sans-serif;max-width:480px;padding:24px">
           <p style="font-size:36px;margin:0 0 12px">🐾</p>
           <p style="font-size:15px;color:#333">A condition (<strong>${conditionKind.replace(/_/g, ' ')}</strong>) at
             <a href="https://barkboard.club/parks/${parkId}" style="color:#d97706">${parkName}</a>
             was ${action}.
           </p>
         </div>`

    await sendMandrillEmail(env.MANDRILL_API_KEY, userRow.email, subject, html)
  }
}

/**
 * Notify a dog's owner that someone sniffed (friended) their dog.
 * In-app notification only — no email for sniff-received.
 */
export async function notifySniffReceived(
  env: FanoutEnv,
  opts: {
    requesterUserId: string
    targetDogId: string
    fromDogId: string
  },
): Promise<void> {
  const db = env.BARK_DB
  const { requesterUserId, targetDogId, fromDogId } = opts

  const [targetDog, fromDog] = await Promise.all([
    db
      .prepare('SELECT owner_user_id, name FROM dogs WHERE id = ?')
      .bind(targetDogId)
      .first<{ owner_user_id: string; name: string }>(),
    db
      .prepare('SELECT name FROM dogs WHERE id = ?')
      .bind(fromDogId)
      .first<{ name: string }>(),
  ])
  if (!targetDog) return
  if (targetDog.owner_user_id === requesterUserId) return

  const text = fromDog
    ? `${fromDog.name} sniffed ${targetDog.name}`
    : `Someone sniffed ${targetDog.name}`
  const payload = { dog_id: targetDogId, from_dog_id: fromDogId, text }
  await writeNotification(db, targetDog.owner_user_id, 'sniff-received', payload)
}
