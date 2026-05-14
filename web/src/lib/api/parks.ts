// Parks API route handler — FR5 (hand-curated parks) + FR8 park detail
// Handles:
//   GET  /api/parks           — list all parks (public)
//   POST /api/parks           — add a park (auth required, 1/user/7d rate limit)
//   GET  /api/parks/:parkId   — park detail + heatmap + active reports + recent feed

import { z } from 'zod'
import type { Auth } from '~/lib/auth'

export interface Env {
  BARK_DB: D1Database
}

// ─── Schemas ────────────────────────────────────────────────────────────────

const CreateParkSchema = z.object({
  name: z.string().min(1).max(120),
  addressText: z.string().min(1).max(300),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  notes: z.string().max(500).optional(),
})

// ─── Helper ─────────────────────────────────────────────────────────────────

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

// ─── Handler ────────────────────────────────────────────────────────────────

export async function handleParksRoute(
  request: Request,
  env: Env,
  auth: Auth,
): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const db = env.BARK_DB

  // GET /api/parks — public, returns all parks ordered by name with active dog count
  if (request.method === 'GET' && path === '/api/parks') {
    const cutoff = Date.now() - 2 * 60 * 60 * 1000
    const result = await db
      .prepare(
        `SELECT p.id, p.name, p.address_text, p.lat, p.lng, p.notes, p.created_at,
          (SELECT COUNT(DISTINCT c.dog_id) FROM checkins c
           WHERE c.park_id = p.id AND c.departed_at IS NULL
           AND c.arrived_at > ?) as active_dog_count
         FROM parks p ORDER BY p.name ASC`,
      )
      .bind(cutoff)
      .all()
    return json(result.results)
  }

  // POST /api/parks — auth-gated, rate-limited
  if (request.method === 'POST' && path === '/api/parks') {
    const session = await auth.api.getSession({ headers: request.headers })
    if (!session?.user) return json({ error: 'Unauthorized' }, 401)

    const userId = session.user.id

    // Rate-limit: 1 park per rolling 7-day window
    const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
    const recent = await db
      .prepare(
        'SELECT COUNT(*) as cnt FROM parks WHERE created_by_user_id = ? AND created_at > ?',
      )
      .bind(userId, sevenDaysAgo)
      .first<{ cnt: number }>()

    if (recent && recent.cnt >= 1) {
      return json(
        {
          error: 'Rate limit: you can add 1 park per 7-day rolling window. Try again later.',
        },
        429,
      )
    }

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return json({ error: 'Invalid JSON' }, 400)
    }
    const parsed = CreateParkSchema.safeParse(body)
    if (!parsed.success) return json({ error: parsed.error.flatten() }, 400)

    const d = parsed.data
    const id = crypto.randomUUID()
    const now = Date.now()

    await db
      .prepare(
        'INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(
        id,
        d.name,
        d.addressText,
        d.lat ?? null,
        d.lng ?? null,
        d.notes ?? null,
        userId,
        now,
      )
      .run()

    const park = await db.prepare('SELECT * FROM parks WHERE id = ?').bind(id).first()
    return json(park, 201)
  }

  // GET /api/parks/:parkId — park detail + heatmap + active reports + recent feed (FR8, FR9, FR10)
  const parkDetailMatch = path.match(/^\/api\/parks\/([^/]+)$/)
  if (request.method === 'GET' && parkDetailMatch) {
    const parkId = parkDetailMatch[1]

    const park = await db.prepare('SELECT * FROM parks WHERE id = ?').bind(parkId).first()
    if (!park) return json({ error: 'Park not found' }, 404)

    const nowMs = Date.now()
    const twoHoursAgo = nowMs - 2 * 60 * 60 * 1000
    const nowSec = Math.floor(nowMs / 1000)

    // Heatmap: distinct dogs checked in (not departed) in last 2 hours
    const activeDogs = await db
      .prepare(
        `SELECT DISTINCT d.id, d.name, d.breed, d.photo_url, d.bio
         FROM checkins c
         JOIN dogs d ON c.dog_id = d.id
         WHERE c.park_id = ?
           AND c.departed_at IS NULL
           AND c.arrived_at >= ?`,
      )
      .bind(parkId, twoHoursAgo)
      .all()

    const heatmap = {
      dogCount: activeDogs.results.length,
      dogs: activeDogs.results,
    }

    // Active reports: not cleared, not expired — join dogs for reporter_dog_name
    const activeReports = await db
      .prepare(
        `SELECT r.*, d.name as reporter_dog_name
         FROM reports r
         JOIN dogs d ON r.reporter_dog_id = d.id
         WHERE r.park_id = ?
           AND r.cleared_at IS NULL
           AND (r.expires_at / 1000) > ?
         ORDER BY r.upvotes DESC, r.created_at DESC`,
      )
      .bind(parkId, nowSec)
      .all()

    // Recent feed: last 30 posts + check-ins from friends of viewer's dogs
    // If unauthenticated, return empty feed (FR4 — no global feed)
    let recentFeed: unknown[] = []
    const session = await auth.api.getSession({ headers: request.headers })

    if (session?.user) {
      const userId = session.user.id

      // Get viewer's dogs
      const myDogs = await db
        .prepare('SELECT id FROM dogs WHERE owner_user_id = ? AND archived = 0')
        .bind(userId)
        .all<{ id: string }>()

      const myDogIds = myDogs.results.map((d) => d.id)

      if (myDogIds.length > 0) {
        // Get mutual friends of all viewer's dogs
        const placeholders = myDogIds.map(() => '?').join(',')
        const friends = await db
          .prepare(
            `SELECT DISTINCT
               CASE WHEN dog_a_id IN (${placeholders}) THEN dog_b_id ELSE dog_a_id END AS friend_dog_id
             FROM sniffs
             WHERE status = 'mutual'
               AND (dog_a_id IN (${placeholders}) OR dog_b_id IN (${placeholders}))`,
          )
          .bind(...myDogIds, ...myDogIds, ...myDogIds)
          .all<{ friend_dog_id: string }>()

        const friendIds = friends.results.map((f) => f.friend_dog_id)
        const allVisibleDogIds = [...myDogIds, ...friendIds]

        if (allVisibleDogIds.length > 0) {
          const fp = allVisibleDogIds.map(() => '?').join(',')

          // Posts at this park from visible dogs (last 20)
          const posts = await db
            .prepare(
              `SELECT 'post' AS type, p.id, p.dog_id, p.text, p.photo_url, p.created_at,
                      d.name as dog_name, d.photo_url as dog_photo_url
               FROM posts p
               JOIN dogs d ON p.dog_id = d.id
               WHERE p.park_id = ? AND p.dog_id IN (${fp}) AND p.deleted_at IS NULL
               ORDER BY p.created_at DESC
               LIMIT 20`,
            )
            .bind(parkId, ...allVisibleDogIds)
            .all()

          // Check-ins at this park from visible dogs (last 20)
          const checkins = await db
            .prepare(
              `SELECT 'checkin' AS type, c.id, c.dog_id, c.arrived_at, c.eta_label, c.vibe_note,
                      d.name as dog_name, d.photo_url as dog_photo_url
               FROM checkins c
               JOIN dogs d ON c.dog_id = d.id
               WHERE c.park_id = ? AND c.dog_id IN (${fp})
               ORDER BY c.arrived_at DESC
               LIMIT 20`,
            )
            .bind(parkId, ...allVisibleDogIds)
            .all()

          // Merge + sort by timestamp
          const merged = [
            ...posts.results.map((p) => ({
              ...p,
              _ts: (p as Record<string, unknown>).created_at as number,
            })),
            ...checkins.results.map((c) => ({
              ...c,
              _ts: (c as Record<string, unknown>).arrived_at as number,
            })),
          ]
          merged.sort((a, b) => b._ts - a._ts)
          recentFeed = merged.slice(0, 30)
        }
      }
    }

    return json({ park, heatmap, activeReports: activeReports.results, recentFeed })
  }

  return json({ error: 'Method not allowed' }, 405)
}
