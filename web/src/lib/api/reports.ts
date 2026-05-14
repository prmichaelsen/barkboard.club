// Reports API route handler — FR9 (typed park condition reports, lifecycle model)
// Handles:
//   GET  /api/parks/:parkId/reports          — active reports at a park
//   POST /api/reports                        — submit report (or corroborate if active dup-kind)
//   POST /api/reports/:id/upvote             — upvote an existing report
//   POST /api/reports/:id/clear              — community-clear with threshold logic (0012)

import { z } from 'zod'
import type { Auth } from '~/lib/auth'
import { extractPhotoKey, moderateImage } from '~/lib/upload/api/moderate'
import { getConditionConfig } from '~/lib/conditions/registry'
import { notifyConditionChange } from '~/lib/notifications/fanout'

export interface Env {
  BARK_DB: D1Database
  ANTHROPIC_API_KEY?: string
  BARK_PHOTOS: R2Bucket
  MANDRILL_API_KEY?: string
}

// ─── Conditions registry ─────────────────────────────────────────────────────
// Source of truth for per-kind lifecycle windows.
// fresh_window_hours: condition is "fresh" (prominent, full color). NULL = structural.
// drop_window_hours:  condition auto-hides after this many hours. NULL = structural (manual clear only).
// expires_at at insert = created_at + drop_window_hours * 3600 * 1000 (ms). NULL for structural.
//
// Canonical TTL table from bark-orchestrator decisions.yaml slug: condition-ttls

interface KindConfig {
  dropWindowHours: number | null
  freshWindowHours: number | null
}

const KIND_REGISTRY: Record<string, KindConfig> = {
  aggressive_dog:   { dropWindowHours: 6,    freshWindowHours: 0.5 },
  park_ranger:      { dropWindowHours: 4,    freshWindowHours: 1   },
  high_traffic:     { dropWindowHours: 4,    freshWindowHours: 1   },
  mud:              { dropWindowHours: 48,   freshWindowHours: 4   },
  ice:              { dropWindowHours: 12,   freshWindowHours: 2   },
  excessive_heat:   { dropWindowHours: 8,    freshWindowHours: 2   },
  no_water:         { dropWindowHours: null, freshWindowHours: null },
  no_fence:         { dropWindowHours: null, freshWindowHours: null },
  broken_gate:      { dropWindowHours: null, freshWindowHours: null },
  broken_equipment: { dropWindowHours: null, freshWindowHours: null },
  // Legacy kinds — kept until old rows expire naturally
  flooded:          { dropWindowHours: 6,    freshWindowHours: 1   },
  closed:           { dropWindowHours: 24,   freshWindowHours: 2   },
  crowded:          { dropWindowHours: 1,    freshWindowHours: 0.5 },
}

const VALID_KINDS = Object.keys(KIND_REGISTRY) as [string, ...string[]]

// ─── Schemas ────────────────────────────────────────────────────────────────

const ReportInput = z.object({
  parkId:         z.string().min(1),
  reporterDogId:  z.string().min(1),
  kind:           z.enum(VALID_KINDS),
  note:           z.string().max(200).optional(),
  photoUrl:       z.string().url().optional(),
})

// ─── Helper ─────────────────────────────────────────────────────────────────

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** Compute is_fresh for a row given its created_at (ms) and fresh_window_hours. */
function computeIsFresh(createdAtMs: number, freshWindowHours: number | null): boolean {
  if (freshWindowHours === null) return true // structural: always "fresh" until cleared
  return Date.now() < createdAtMs + freshWindowHours * 3600 * 1000
}

// ─── Handler ────────────────────────────────────────────────────────────────

export async function handleReportsRoute(
  request: Request,
  env: Env,
  auth: Auth,
): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const db = env.BARK_DB

  // GET /api/parks/:parkId/reports — public, active reports at a park (FR9)
  const parkReportsMatch = path.match(/^\/api\/parks\/([^/]+)\/reports$/)
  if (parkReportsMatch && request.method === 'GET') {
    const parkId = parkReportsMatch[1]
    const nowMs = Date.now()

    const result = await db
      .prepare(
        `SELECT r.id, r.park_id, r.kind, r.note, r.photo_url, r.created_at,
                r.expires_at, r.upvotes, r.clear_votes, r.cleared_by,
                d.name as reporter_dog_name
         FROM reports r
         JOIN dogs d ON r.reporter_dog_id = d.id
         WHERE r.park_id = ?
           AND r.cleared_at IS NULL
           AND (r.expires_at IS NULL OR r.expires_at > ?)
         ORDER BY r.upvotes DESC, r.created_at DESC`,
      )
      .bind(parkId, nowMs)
      .all<{
        id: string
        park_id: string
        kind: string
        note: string | null
        photo_url: string | null
        created_at: number
        expires_at: number | null
        upvotes: number
        clear_votes: number
        cleared_by: string | null
        reporter_dog_name: string
      }>()

    const rows = result.results.map((r) => {
      const cfg = getConditionConfig(r.kind)
      const isFresh =
        cfg.fresh_window_hours === null
          ? true
          : r.created_at + cfg.fresh_window_hours * 3600 * 1000 > nowMs
      return {
        ...r,
        reported_at: new Date(r.created_at).toISOString(),
        is_fresh: isFresh,
      }
    })

    return json(rows)
  }

  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return json({ error: 'Unauthorized' }, 401)
  const userId = session.user.id

  // POST /api/reports — submit or corroborate (FR9)
  if (request.method === 'POST' && path === '/api/reports') {
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return json({ error: 'Invalid JSON' }, 400)
    }
    const parsed = ReportInput.safeParse(body)
    if (!parsed.success) return json({ error: parsed.error.flatten() }, 400)

    const { parkId, reporterDogId, kind, note, photoUrl } = parsed.data
    const cfg = KIND_REGISTRY[kind]!

    // Verify reporterDogId belongs to session user
    const dog = await db
      .prepare('SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0')
      .bind(reporterDogId, userId)
      .first()
    if (!dog) return json({ error: 'Dog not found or not owned by you' }, 403)

    // Moderate photo if provided (FR12)
    if (photoUrl) {
      if (!env.ANTHROPIC_API_KEY) return json({ error: 'Image moderation unavailable' }, 503)
      const photoKey = extractPhotoKey(photoUrl)
      if (!photoKey) return json({ error: 'Invalid photo URL' }, 422)
      let modResult
      try {
        modResult = await moderateImage(photoKey, { ANTHROPIC_API_KEY: env.ANTHROPIC_API_KEY, BARK_PHOTOS: env.BARK_PHOTOS })
      } catch {
        return json({ error: 'Image moderation service unavailable, please try again' }, 503)
      }
      if (!modResult.safe) {
        return json({ error: 'Image rejected by content check', reason: modResult.reason }, 422)
      }
    }

    const now = Date.now()
    const expiresAt = cfg.dropWindowHours !== null
      ? now + cfg.dropWindowHours * 3600 * 1000
      : null

    // Check for existing active report of same kind on same park
    const existing = await db
      .prepare(
        `SELECT id, upvotes FROM reports
         WHERE park_id = ? AND kind = ?
           AND cleared_at IS NULL
           AND (expires_at IS NULL OR expires_at > ?)
         ORDER BY created_at DESC
         LIMIT 1`,
      )
      .bind(parkId, kind, now)
      .first<{ id: string; upvotes: number }>()

    if (existing) {
      // Check if this dog already upvoted
      const alreadyUpvoted = await db
        .prepare('SELECT 1 FROM report_upvotes WHERE report_id = ? AND dog_id = ?')
        .bind(existing.id, reporterDogId)
        .first()

      if (!alreadyUpvoted) {
        await db
          .prepare('INSERT INTO report_upvotes (report_id, dog_id, created_at) VALUES (?, ?, ?)')
          .bind(existing.id, reporterDogId, now)
          .run()
        await db
          .prepare('UPDATE reports SET upvotes = upvotes + 1 WHERE id = ?')
          .bind(existing.id)
          .run()
      }

      const updated = await db.prepare('SELECT * FROM reports WHERE id = ?').bind(existing.id).first()
      return json(updated)
    }

    // No active report — create a new one with lifecycle columns
    const id = crypto.randomUUID()
    await db
      .prepare(
        `INSERT INTO reports
           (id, park_id, reporter_dog_id, kind, note, photo_url, created_at, expires_at,
            upvotes, clear_votes, fresh_window_hours)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?)`,
      )
      .bind(
        id, parkId, reporterDogId, kind, note ?? null, photoUrl ?? null,
        now, expiresAt, cfg.freshWindowHours,
      )
      .run()

    const report = await db.prepare('SELECT * FROM reports WHERE id = ?').bind(id).first()

    // Fan-out: notify users who favorited this park (fire-and-forget)
    const parkRow = await db.prepare('SELECT name FROM parks WHERE id = ?').bind(parkId).first<{ name: string }>()
    notifyConditionChange(env, { actorUserId: userId, parkId, conditionKind: kind, action: 'added', parkName: parkRow?.name ?? '' }).catch(err => {
      console.error('[bark][notifications] notifyConditionChange error', err)
    })

    return json(report, 201)
  }

  // POST /api/reports/:id/upvote — direct upvote (FR9)
  const upvoteMatch = path.match(/^\/api\/reports\/([^/]+)\/upvote$/)
  if (request.method === 'POST' && upvoteMatch) {
    const reportId = upvoteMatch[1]

    const myDog = await db
      .prepare(
        'SELECT id FROM dogs WHERE owner_user_id = ? AND archived = 0 ORDER BY created_at ASC LIMIT 1',
      )
      .bind(userId)
      .first<{ id: string }>()
    if (!myDog) return json({ error: 'You must have a dog to upvote' }, 403)

    const alreadyUpvoted = await db
      .prepare('SELECT 1 FROM report_upvotes WHERE report_id = ? AND dog_id = ?')
      .bind(reportId, myDog.id)
      .first()

    if (!alreadyUpvoted) {
      await db
        .prepare('INSERT INTO report_upvotes (report_id, dog_id, created_at) VALUES (?, ?, ?)')
        .bind(reportId, myDog.id, Date.now())
        .run()
      await db
        .prepare('UPDATE reports SET upvotes = upvotes + 1 WHERE id = ?')
        .bind(reportId)
        .run()
    }

    const report = await db
      .prepare('SELECT upvotes FROM reports WHERE id = ?')
      .bind(reportId)
      .first<{ upvotes: number }>()
    if (!report) return json({ error: 'Report not found' }, 404)

    return json({ upvotes: report.upvotes })
  }

  // POST /api/parks/:parkId/reports/:id/clear — park-scoped community-clear alias
  const parkClearMatch = path.match(/^\/api\/parks\/[^/]+\/reports\/([^/]+)\/clear$/)
  if (request.method === 'POST' && parkClearMatch) {
    const reportId = parkClearMatch[1]
    const report = await db
      .prepare(
        `SELECT r.id, r.park_id, r.kind, r.reporter_dog_id, r.expires_at, r.clear_votes, r.cleared_at,
                d.owner_user_id as reporter_user_id
         FROM reports r
         JOIN dogs d ON r.reporter_dog_id = d.id
         WHERE r.id = ?`,
      )
      .bind(reportId)
      .first<{
        id: string
        park_id: string
        kind: string
        reporter_dog_id: string
        expires_at: number | null
        clear_votes: number
        cleared_at: number | null
        reporter_user_id: string
      }>()
    if (!report) return json({ error: 'Report not found' }, 404)
    if (report.cleared_at !== null) return json({ error: 'Already cleared' }, 409)
    const now = Date.now()
    const isSelfClear = report.reporter_user_id === userId
    const isTransient = report.expires_at !== null
    const threshold = isTransient ? 1 : 2
    if (isSelfClear) {
      await db.prepare('UPDATE reports SET cleared_at = ?, cleared_by = ? WHERE id = ?').bind(now, userId, reportId).run()
      // Fan-out: notify park favorites (fire-and-forget)
      const parkRow2 = await db.prepare('SELECT name FROM parks WHERE id = ?').bind(report.park_id).first<{ name: string }>()
      notifyConditionChange(env, { actorUserId: userId, parkId: report.park_id, conditionKind: report.kind, action: 'cleared', parkName: parkRow2?.name ?? '' }).catch(err => {
        console.error('[bark][notifications] notifyConditionChange error', err)
      })
      return json({ ok: true, cleared: true })
    }
    const newVotes = report.clear_votes + 1
    if (newVotes >= threshold) {
      await db.prepare('UPDATE reports SET cleared_at = ?, cleared_by = ?, clear_votes = ? WHERE id = ?').bind(now, userId, newVotes, reportId).run()
      // Fan-out: notify park favorites (fire-and-forget)
      const parkRow2 = await db.prepare('SELECT name FROM parks WHERE id = ?').bind(report.park_id).first<{ name: string }>()
      notifyConditionChange(env, { actorUserId: userId, parkId: report.park_id, conditionKind: report.kind, action: 'cleared', parkName: parkRow2?.name ?? '' }).catch(err => {
        console.error('[bark][notifications] notifyConditionChange error', err)
      })
      return json({ ok: true, cleared: true, clear_votes: newVotes })
    } else {
      await db.prepare('UPDATE reports SET clear_votes = ? WHERE id = ?').bind(newVotes, reportId).run()
      return json({ ok: true, cleared: false, clear_votes: newVotes, threshold })
    }
  }

  // POST /api/reports/:id/clear — community-clear with threshold logic (FR9 + 0012)
  // Community-clear policy (bark-orchestrator decisions.yaml slug: condition-clear-policy):
  //   Self-clear (reporter == requester): instant regardless of type.
  //   Transient (expires_at IS NOT NULL): 1 vote clears.
  //   Structural (expires_at IS NULL): 2 votes required.
  const clearMatch = path.match(/^\/api\/reports\/([^/]+)\/clear$/)
  if (request.method === 'POST' && clearMatch) {
    const reportId = clearMatch[1]

    const report = await db
      .prepare(
        `SELECT r.id, r.park_id, r.kind, r.reporter_dog_id, r.expires_at, r.clear_votes, r.cleared_at,
                d.owner_user_id as reporter_user_id
         FROM reports r
         JOIN dogs d ON r.reporter_dog_id = d.id
         WHERE r.id = ?`,
      )
      .bind(reportId)
      .first<{
        id: string
        park_id: string
        kind: string
        reporter_dog_id: string
        expires_at: number | null
        clear_votes: number
        cleared_at: number | null
        reporter_user_id: string
      }>()

    if (!report) return json({ error: 'Report not found' }, 404)
    if (report.cleared_at !== null) return json({ error: 'Already cleared' }, 409)

    const now = Date.now()
    const isSelfClear = report.reporter_user_id === userId
    const isTransient = report.expires_at !== null
    const threshold = isTransient ? 1 : 2

    if (isSelfClear) {
      // Instant clear
      await db
        .prepare('UPDATE reports SET cleared_at = ?, cleared_by = ? WHERE id = ?')
        .bind(now, userId, reportId)
        .run()
      // Fan-out: notify park favorites (fire-and-forget)
      const parkRow3 = await db.prepare('SELECT name FROM parks WHERE id = ?').bind(report.park_id).first<{ name: string }>()
      notifyConditionChange(env, { actorUserId: userId, parkId: report.park_id, conditionKind: report.kind, action: 'cleared', parkName: parkRow3?.name ?? '' }).catch(err => {
        console.error('[bark][notifications] notifyConditionChange error', err)
      })
      return json({ ok: true, cleared: true })
    }

    // Community clear: increment and check threshold
    const newVotes = report.clear_votes + 1
    if (newVotes >= threshold) {
      await db
        .prepare('UPDATE reports SET cleared_at = ?, cleared_by = ?, clear_votes = ? WHERE id = ?')
        .bind(now, userId, newVotes, reportId)
        .run()
      // Fan-out: notify park favorites (fire-and-forget)
      const parkRow3 = await db.prepare('SELECT name FROM parks WHERE id = ?').bind(report.park_id).first<{ name: string }>()
      notifyConditionChange(env, { actorUserId: userId, parkId: report.park_id, conditionKind: report.kind, action: 'cleared', parkName: parkRow3?.name ?? '' }).catch(err => {
        console.error('[bark][notifications] notifyConditionChange error', err)
      })
      return json({ ok: true, cleared: true, clear_votes: newVotes })
    } else {
      await db
        .prepare('UPDATE reports SET clear_votes = ? WHERE id = ?')
        .bind(newVotes, reportId)
        .run()
      return json({ ok: true, cleared: false, clear_votes: newVotes, threshold })
    }
  }

  return json({ error: 'Not found' }, 404)
}
