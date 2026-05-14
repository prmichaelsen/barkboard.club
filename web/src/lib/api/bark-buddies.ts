// Bark-buddies API route handler — FR16
// Broadcaster-granted visibility: broadcaster grants an audience dog permission to see
// their check-ins distinctly. Requires a pre-existing mutual sniff edge.
//
// Routes:
//   GET  /api/bark-buddies              — list relationships for current user's dogs
//   GET  /api/bark-buddies/feed         — recent check-ins from broadcasters (audience view)
//   POST /api/bark-buddies              — broadcaster grants audience visibility
//   DELETE /api/bark-buddies            — broadcaster revokes audience grant
//   PATCH /api/bark-buddies/mute        — audience toggles mute on a broadcaster

import type { Auth } from '~/lib/auth'

export interface Env {
  BARK_DB: D1Database
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export async function handleBarkBuddiesRoute(
  request: Request,
  env: Env,
  auth: Auth,
): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const db = env.BARK_DB

  // Auth required for all routes
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return json({ error: 'Unauthorized' }, 401)
  const userId = session.user.id

  // Fetch all active dogs owned by this user (helper used in multiple routes)
  async function getMyDogIds(): Promise<string[]> {
    const rows = await db
      .prepare('SELECT id FROM dogs WHERE owner_user_id = ? AND archived = 0')
      .bind(userId)
      .all<{ id: string }>()
    return rows.results.map(r => r.id)
  }

  // ── GET /api/bark-buddies/feed ─────────────────────────────────────────────
  // Recent check-ins from broadcasters that have added any of my dogs as audience.
  // Filtered to non-muted rows, last 48h, max 50.
  if (request.method === 'GET' && path === '/api/bark-buddies/feed') {
    const cutoff = Date.now() - 48 * 60 * 60 * 1000

    // Owner-scoped fan-out: any check-in by any dog belonging to a broadcaster
    // owner that this user is subscribed to (via audience_owner_id = userId).
    // New dogs added to the broadcaster's account automatically appear here.
    // DISTINCT guards against duplicate rows when a broadcaster-owner has
    // multiple bark_buddy rows (one per audience dog).
    const rows = await db
      .prepare(
        `SELECT DISTINCT
           c.id, c.dog_id, c.park_id, c.arrived_at, c.departed_at,
           c.eta_label, c.vibe_note,
           d.name  AS dog_name,
           d.breed AS dog_breed,
           d.photo_url AS dog_photo_url,
           p.name  AS park_name
         FROM checkins c
         JOIN dogs d ON c.dog_id = d.id
         JOIN parks p ON c.park_id = p.id
         JOIN bark_buddies bb ON bb.broadcaster_owner_id = d.owner_user_id
         WHERE bb.audience_owner_id = ?
           AND bb.audience_muted = 0
           AND c.arrived_at > ?
         ORDER BY c.arrived_at DESC
         LIMIT 50`,
      )
      .bind(userId, cutoff)
      .all()

    return json(rows.results)
  }

  // ── GET /api/bark-buddies/eligible ────────────────────────────────────────
  // Returns mutual-sniff friends of broadcasterDogId not already in bark_buddies.
  // Used by the "Add listener" flow on the dog profile page.
  if (request.method === 'GET' && path === '/api/bark-buddies/eligible') {
    const broadcasterDogId = url.searchParams.get('broadcasterDogId')
    if (!broadcasterDogId) return json({ error: 'broadcasterDogId required' }, 400)

    // Verify ownership
    const myDog = await db
      .prepare('SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0')
      .bind(broadcasterDogId, userId)
      .first()
    if (!myDog) return json({ error: 'Dog not found or not yours' }, 404)

    // Eligible audience dogs: mutual sniff partners whose OWNER is not already
    // subscribed at the owner level (broadcaster_owner_id = broadcaster's owner).
    // This prevents showing dogs from owners already linked.
    const rows = await db
      .prepare(
        `SELECT d.id, d.name, d.photo_url
         FROM sniffs s
         JOIN dogs d ON d.id = CASE
           WHEN s.dog_a_id = ? THEN s.dog_b_id
           ELSE s.dog_a_id
         END
         WHERE (s.dog_a_id = ? OR s.dog_b_id = ?)
           AND s.status = 'mutual'
           AND d.archived = 0
           AND d.owner_user_id NOT IN (
             SELECT audience_owner_id
             FROM bark_buddies
             WHERE broadcaster_dog_id = ?
               AND audience_owner_id IS NOT NULL
           )`,
      )
      .bind(broadcasterDogId, broadcasterDogId, broadcasterDogId, broadcasterDogId)
      .all<{ id: string; name: string; photo_url: string | null }>()

    return json({ eligible: rows.results })
  }

  // ── GET /api/bark-buddies ──────────────────────────────────────────────────
  // Returns two lists:
  //   as_broadcaster: rows where my dog is the broadcaster (I granted visibility)
  //   as_audience:    rows where my dog is the audience (someone granted me visibility)
  if (request.method === 'GET') {
    const myDogIds = await getMyDogIds()
    if (myDogIds.length === 0) return json({ as_broadcaster: [], as_audience: [] })

    const placeholders = myDogIds.map(() => '?').join(',')

    const [asBroadcaster, asAudience] = await Promise.all([
      db
        .prepare(
          `SELECT bb.broadcaster_dog_id, bb.audience_dog_id, bb.created_at, bb.audience_muted,
                  d.name AS audience_dog_name, d.photo_url AS audience_dog_photo_url,
                  bb.audience_owner_id,
                  COALESCE(NULLIF(u.name, ''), u.email) AS audience_owner_display_name
           FROM bark_buddies bb
           JOIN dogs d ON d.id = bb.audience_dog_id
           LEFT JOIN "user" u ON u.id = bb.audience_owner_id
           WHERE bb.broadcaster_dog_id IN (${placeholders})`,
        )
        .bind(...myDogIds)
        .all(),
      db
        .prepare(
          `SELECT bb.broadcaster_dog_id, bb.audience_dog_id, bb.created_at, bb.audience_muted,
                  d.name AS broadcaster_dog_name, d.photo_url AS broadcaster_dog_photo_url,
                  bb.broadcaster_owner_id,
                  COALESCE(NULLIF(u.name, ''), u.email) AS broadcaster_owner_display_name
           FROM bark_buddies bb
           JOIN dogs d ON d.id = bb.broadcaster_dog_id
           LEFT JOIN "user" u ON u.id = bb.broadcaster_owner_id
           WHERE bb.audience_dog_id IN (${placeholders})`,
        )
        .bind(...myDogIds)
        .all(),
    ])

    return json({
      as_broadcaster: asBroadcaster.results,
      as_audience: asAudience.results,
    })
  }

  // ── POST /api/bark-buddies ─────────────────────────────────────────────────
  // Broadcaster grants audience visibility.
  // Body: { broadcasterDogId, audienceDogId }
  // Session user must own broadcasterDogId. Requires mutual sniff.
  if (request.method === 'POST') {
    let body: unknown
    try { body = await request.json() } catch { return json({ error: 'Invalid JSON' }, 400) }
    const { broadcasterDogId, audienceDogId } = body as {
      broadcasterDogId?: string
      audienceDogId?: string
    }
    if (!broadcasterDogId || !audienceDogId) {
      return json({ error: 'broadcasterDogId and audienceDogId required' }, 400)
    }
    if (broadcasterDogId === audienceDogId) {
      return json({ error: 'A dog cannot be its own audience' }, 400)
    }

    // Verify ownership — also fetch owner_user_id for owner-level columns
    const myDog = await db
      .prepare('SELECT id, owner_user_id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0')
      .bind(broadcasterDogId, userId)
      .first<{ id: string; owner_user_id: string }>()
    if (!myDog) return json({ error: 'Broadcaster dog not found or not yours' }, 404)

    // Verify audience dog exists — also fetch owner_user_id
    const audienceDog = await db
      .prepare('SELECT id, owner_user_id FROM dogs WHERE id = ? AND archived = 0')
      .bind(audienceDogId)
      .first<{ id: string; owner_user_id: string }>()
    if (!audienceDog) return json({ error: 'Audience dog not found' }, 404)

    // Require mutual sniff
    const [a, b] = broadcasterDogId < audienceDogId
      ? [broadcasterDogId, audienceDogId]
      : [audienceDogId, broadcasterDogId]
    const sniff = await db
      .prepare("SELECT status FROM sniffs WHERE dog_a_id = ? AND dog_b_id = ? AND status = 'mutual'")
      .bind(a, b)
      .first()
    if (!sniff) {
      return json({ error: 'Dogs must be mutual sniffs first' }, 400)
    }

    // Upsert — populate owner columns so feed fan-out uses owner-level resolution
    const now = Date.now()
    await db
      .prepare(
        `INSERT INTO bark_buddies
           (broadcaster_dog_id, audience_dog_id, broadcaster_owner_id, audience_owner_id, created_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (broadcaster_dog_id, audience_dog_id) DO UPDATE SET
           broadcaster_owner_id = excluded.broadcaster_owner_id,
           audience_owner_id = excluded.audience_owner_id`,
      )
      .bind(broadcasterDogId, audienceDogId, myDog.owner_user_id, audienceDog.owner_user_id, now)
      .run()

    return json({ ok: true }, 201)
  }

  // ── DELETE /api/bark-buddies ───────────────────────────────────────────────
  // Broadcaster revokes audience grant.
  // Body: { broadcasterDogId, audienceDogId }
  // Session user must own broadcasterDogId.
  if (request.method === 'DELETE') {
    let body: unknown
    try { body = await request.json() } catch { return json({ error: 'Invalid JSON' }, 400) }
    const { broadcasterDogId, audienceDogId } = body as {
      broadcasterDogId?: string
      audienceDogId?: string
    }
    if (!broadcasterDogId || !audienceDogId) {
      return json({ error: 'broadcasterDogId and audienceDogId required' }, 400)
    }

    // Verify ownership
    const myDog = await db
      .prepare('SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0')
      .bind(broadcasterDogId, userId)
      .first()
    if (!myDog) return json({ error: 'Broadcaster dog not found or not yours' }, 404)

    await db
      .prepare('DELETE FROM bark_buddies WHERE broadcaster_dog_id = ? AND audience_dog_id = ?')
      .bind(broadcasterDogId, audienceDogId)
      .run()

    return json({ ok: true })
  }

  // ── PATCH /api/bark-buddies/mute ───────────────────────────────────────────
  // Audience toggles mute on a broadcaster.
  // Body: { broadcasterDogId, audienceDogId, muted }
  // Session user must own audienceDogId.
  if (request.method === 'PATCH' && path === '/api/bark-buddies/mute') {
    let body: unknown
    try { body = await request.json() } catch { return json({ error: 'Invalid JSON' }, 400) }
    const { broadcasterDogId, audienceDogId, muted } = body as {
      broadcasterDogId?: string
      audienceDogId?: string
      muted?: boolean
    }
    if (!broadcasterDogId || !audienceDogId || muted === undefined) {
      return json({ error: 'broadcasterDogId, audienceDogId, and muted required' }, 400)
    }

    // Verify session user owns the audience dog
    const myDog = await db
      .prepare('SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0')
      .bind(audienceDogId, userId)
      .first()
    if (!myDog) return json({ error: 'Audience dog not found or not yours' }, 404)

    await db
      .prepare('UPDATE bark_buddies SET audience_muted = ? WHERE broadcaster_dog_id = ? AND audience_dog_id = ?')
      .bind(muted ? 1 : 0, broadcasterDogId, audienceDogId)
      .run()

    return json({ ok: true })
  }

  return json({ error: 'Method not allowed' }, 405)
}
