// Reports API route handler — FR9 (typed park condition reports, kind-derived expiry)
// Handles:
//   POST /api/reports                    — submit report (or corroborate if active dup-kind)
//   POST /api/reports/:id/upvote         — upvote an existing report
//   POST /api/reports/:id/clear          — clear (mark cleared_at) a report

import { z } from 'zod'
import type { Auth } from '~/lib/auth'
import { moderateImage, R2_PUBLIC_PREFIX } from '~/lib/upload/api/moderate'
import { getDropWindowMs } from '~/lib/conditions/registry'

export interface Env {
  BARK_DB: D1Database
  ANTHROPIC_API_KEY?: string
  BARK_PHOTOS: R2Bucket
}

// ─── Schemas ────────────────────────────────────────────────────────────────
// TTL computation delegated to CONDITION_TTL_REGISTRY (~/lib/conditions/registry).
// Add new condition types here AND to the registry to keep them in sync.

const CONDITION_KINDS = [
  // Safety
  'aggressive_dog',
  // Authority
  'park_ranger',
  // Traffic
  'high_traffic',
  'crowded',
  // Weather / environmental
  'mud',
  'ice',
  'excessive_heat',
  'flooded',
  // Structural
  'no_water',
  'no_fence',
  'broken_gate',
  'broken_equipment',
  'closed',
] as const

const ReportInput = z.object({
  parkId: z.string().min(1),
  reporterDogId: z.string().min(1),
  kind: z.enum(CONDITION_KINDS),
  note: z.string().max(200).optional(),
  photoUrl: z.string().url().optional(),
})

// ─── Helper ─────────────────────────────────────────────────────────────────

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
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
    const nowSec = Math.floor(Date.now() / 1000)

    const result = await db
      .prepare(
        `SELECT r.id, r.park_id, r.kind, r.note, r.photo_url, r.created_at,
                r.expires_at, r.upvotes, d.name as reporter_dog_name
         FROM reports r
         JOIN dogs d ON r.reporter_dog_id = d.id
         WHERE r.park_id = ?
           AND r.cleared_at IS NULL
           AND (r.expires_at / 1000) > ?
         ORDER BY r.upvotes DESC, r.created_at DESC`,
      )
      .bind(parkId, nowSec)
      .all<{
        id: string
        park_id: string
        kind: string
        note: string | null
        photo_url: string | null
        created_at: number
        expires_at: number
        upvotes: number
        reporter_dog_name: string
      }>()

    return json(result.results)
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

    // Verify reporterDogId belongs to session user
    const dog = await db
      .prepare('SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0')
      .bind(reporterDogId, userId)
      .first()
    if (!dog) return json({ error: 'Dog not found or not owned by you' }, 403)

    // Moderate photo if provided (FR12)
    if (photoUrl) {
      if (!env.ANTHROPIC_API_KEY) return json({ error: 'Image moderation unavailable' }, 503)
      const photoKey = photoUrl.startsWith(R2_PUBLIC_PREFIX + '/')
        ? photoUrl.slice(R2_PUBLIC_PREFIX.length + 1)
        : null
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
    const nowSec = Math.floor(now / 1000)

    // Check for existing active report of same kind on same park
    const existing = await db
      .prepare(
        `SELECT id, upvotes FROM reports
         WHERE park_id = ? AND kind = ?
           AND cleared_at IS NULL
           AND (expires_at / 1000) > ?
         ORDER BY created_at DESC
         LIMIT 1`,
      )
      .bind(parkId, kind, nowSec)
      .first<{ id: string; upvotes: number }>()

    if (existing) {
      // Check if this dog already upvoted
      const alreadyUpvoted = await db
        .prepare('SELECT 1 FROM report_upvotes WHERE report_id = ? AND dog_id = ?')
        .bind(existing.id, reporterDogId)
        .first()

      if (!alreadyUpvoted) {
        // Insert upvote row + increment counter
        await db
          .prepare('INSERT INTO report_upvotes (report_id, dog_id, created_at) VALUES (?, ?, ?)')
          .bind(existing.id, reporterDogId, now)
          .run()
        await db
          .prepare('UPDATE reports SET upvotes = upvotes + 1 WHERE id = ?')
          .bind(existing.id)
          .run()
      }

      const updated = await db
        .prepare('SELECT * FROM reports WHERE id = ?')
        .bind(existing.id)
        .first()
      return json(updated)
    }

    // No active report — create a new one
    const ttlMs = getDropWindowMs(kind)
    const id = crypto.randomUUID()

    await db
      .prepare(
        `INSERT INTO reports
           (id, park_id, reporter_dog_id, kind, note, photo_url, created_at, expires_at, upvotes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      )
      .bind(id, parkId, reporterDogId, kind, note ?? null, photoUrl ?? null, now, now + ttlMs)
      .run()

    const report = await db.prepare('SELECT * FROM reports WHERE id = ?').bind(id).first()
    return json(report, 201)
  }

  // POST /api/reports/:id/upvote — direct upvote (FR9)
  const upvoteMatch = path.match(/^\/api\/reports\/([^/]+)\/upvote$/)
  if (request.method === 'POST' && upvoteMatch) {
    const reportId = upvoteMatch[1]

    // Require a dog — use first owned dog for upvote attribution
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

  // POST /api/reports/:id/clear — clear a report (FR9)
  const clearMatch = path.match(/^\/api\/reports\/([^/]+)\/clear$/)
  if (request.method === 'POST' && clearMatch) {
    const reportId = clearMatch[1]

    const report = await db
      .prepare('SELECT id FROM reports WHERE id = ?')
      .bind(reportId)
      .first()
    if (!report) return json({ error: 'Report not found' }, 404)

    await db
      .prepare('UPDATE reports SET cleared_at = ? WHERE id = ?')
      .bind(Date.now(), reportId)
      .run()

    return json({ ok: true })
  }

  return json({ error: 'Not found' }, 404)
}
