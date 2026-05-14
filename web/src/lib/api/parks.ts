// Parks API route handler — DR5 (research-ingested parks) + FR8 park detail
// Handles:
//   GET  /api/parks           — list all parks (public)
//   GET  /api/parks/:parkId   — park detail + heatmap + active reports + recent feed
// Note: POST /api/parks removed — parks are now ingested by bark-park-researcher track.

import type { Auth } from '~/lib/auth'

export interface Env {
  BARK_DB: D1Database
}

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
    const nowMs = Date.now()
    const cutoff = nowMs - 2 * 60 * 60 * 1000
    const result = await db
      .prepare(
        `SELECT p.id, p.name, p.address_text, p.lat, p.lng, p.notes, p.created_at,
          (SELECT COUNT(DISTINCT c.dog_id) FROM checkins c
           WHERE c.park_id = p.id AND c.departed_at IS NULL
           AND c.arrived_at > ?) as active_dog_count,
          (SELECT COUNT(*) FROM reports r
           WHERE r.park_id = p.id
             AND r.cleared_at IS NULL
             AND (r.expires_at IS NULL OR r.expires_at > ?)) as active_report_count
         FROM parks p ORDER BY p.name ASC`,
      )
      .bind(cutoff, nowMs)
      .all()
    return json(result.results)
  }

  // GET /api/parks/:parkId — park detail + heatmap + active reports + recent feed (FR8, FR9, FR10)
  const parkDetailMatch = path.match(/^\/api\/parks\/([^/]+)$/)
  if (request.method === 'GET' && parkDetailMatch) {
    const parkId = parkDetailMatch[1]

    const park = await db.prepare('SELECT * FROM parks WHERE id = ?').bind(parkId).first()
    if (!park) return json({ error: 'Park not found' }, 404)

    const nowMs = Date.now()
    const twoHoursAgo = nowMs - 2 * 60 * 60 * 1000

    // Heatmap: latest active check-in per dog — includes eta_label + arrived_at for split UI
    const activeDogs = await db
      .prepare(
        `SELECT d.id, d.name, d.breed, d.photo_url, d.bio, c.eta_label, c.arrived_at
         FROM checkins c
         JOIN dogs d ON c.dog_id = d.id
         INNER JOIN (
           SELECT dog_id, MAX(arrived_at) AS max_arrived
           FROM checkins
           WHERE park_id = ? AND departed_at IS NULL AND arrived_at >= ?
           GROUP BY dog_id
         ) latest ON c.dog_id = latest.dog_id AND c.arrived_at = latest.max_arrived
         WHERE c.park_id = ? AND c.departed_at IS NULL`,
      )
      .bind(parkId, twoHoursAgo, parkId)
      .all()

    const heatmap = {
      dogCount: activeDogs.results.length,
      dogs: activeDogs.results,
    }

    // Active reports: not cleared, not expired — join dogs for reporter_dog_name
    // Uses lifecycle filter from migration 0012: expires_at nullable for structural conditions
    const activeReports = await db
      .prepare(
        `SELECT r.*, d.name as reporter_dog_name
         FROM reports r
         JOIN dogs d ON r.reporter_dog_id = d.id
         WHERE r.park_id = ?
           AND r.cleared_at IS NULL
           AND (r.expires_at IS NULL OR r.expires_at > ?)
         ORDER BY r.upvotes DESC, r.created_at DESC`,
      )
      .bind(parkId, nowMs)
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
