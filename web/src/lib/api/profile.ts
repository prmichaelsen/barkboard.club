// Profile API route handler
// Handles:
//   GET  /api/profile/:ownerId   — public owner profile (no auth required)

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

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000

export async function handleProfileRoute(
  request: Request,
  env: Env,
  _auth: Auth,
): Promise<Response> {
  if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405)

  const url = new URL(request.url)
  const match = url.pathname.match(/^\/api\/profile\/([^/]+)$/)
  if (!match) return json({ error: 'Not found' }, 404)

  const ownerId = match[1]
  const db = env.BARK_DB

  // Owner must exist
  const owner = await db
    .prepare(`SELECT id, name, email FROM "user" WHERE id = ?`)
    .bind(ownerId)
    .first<{ id: string; name: string; email: string }>()
  if (!owner) return json({ error: 'Not found' }, 404)

  // Display name: name column, or email prefix as fallback
  const display_name = owner.name || owner.email.split('@')[0]

  // Dogs owned by this user
  const dogsResult = await db
    .prepare(`SELECT id, name, breed, photo_url FROM dogs WHERE owner_user_id = ? AND archived = 0 ORDER BY created_at ASC`)
    .bind(ownerId)
    .all<{ id: string; name: string; breed: string | null; photo_url: string | null }>()
  const dogs = dogsResult.results

  const dogIds = dogs.map(d => d.id)
  const dog_count = dogIds.length

  // Buddy count: count unique mutual sniff relationships across all the owner's dogs
  let buddy_count = 0
  if (dogIds.length > 0) {
    const placeholders = dogIds.map(() => '?').join(',')
    const buddyRow = await db
      .prepare(`
        SELECT COUNT(DISTINCT CASE
          WHEN dog_a_id IN (${placeholders}) THEN dog_b_id
          ELSE dog_a_id
        END) AS cnt
        FROM sniffs
        WHERE status = 'mutual'
          AND (dog_a_id IN (${placeholders}) OR dog_b_id IN (${placeholders}))
      `)
      .bind(...dogIds, ...dogIds, ...dogIds)
      .first<{ cnt: number }>()
    buddy_count = buddyRow?.cnt ?? 0
  }

  // Recent parks: distinct parks visited in last 30 days, up to 5
  const recentParksRows = dogIds.length > 0
    ? await (async () => {
        const since = Date.now() - THIRTY_DAYS_MS
        const placeholders = dogIds.map(() => '?').join(',')
        return db
          .prepare(`
            SELECT c.park_id, p.name AS park_name, MAX(c.arrived_at) AS last_visit
            FROM checkins c
            JOIN parks p ON p.id = c.park_id
            WHERE c.dog_id IN (${placeholders})
              AND c.arrived_at >= ?
            GROUP BY c.park_id
            ORDER BY last_visit DESC
            LIMIT 5
          `)
          .bind(...dogIds, since)
          .all<{ park_id: string; park_name: string; last_visit: number }>()
      })()
    : { results: [] }

  const recent_parks = recentParksRows.results.map(r => ({
    park_id: r.park_id,
    park_name: r.park_name,
    last_visit: Math.floor(r.last_visit / 1000), // stored as ms, return as unix seconds
  }))

  // Recent posts: last 5 public posts across all owner's dogs
  const recentPostsRows = dogIds.length > 0
    ? await (async () => {
        const placeholders = dogIds.map(() => '?').join(',')
        return db
          .prepare(`
            SELECT
              po.id, d.name AS dog_name, po.text AS content, po.created_at,
              pa.name AS park_name
            FROM posts po
            JOIN dogs d ON d.id = po.dog_id
            LEFT JOIN parks pa ON pa.id = po.park_id
            WHERE po.dog_id IN (${placeholders})
              AND po.deleted_at IS NULL
              AND po.kind = 'bark'
            ORDER BY po.created_at DESC
            LIMIT 5
          `)
          .bind(...dogIds)
          .all<{ id: string; dog_name: string; content: string; created_at: number; park_name: string | null }>()
      })()
    : { results: [] }

  const recent_posts = recentPostsRows.results.map(r => ({
    id: r.id,
    dog_name: r.dog_name,
    content: r.content,
    created_at: Math.floor(r.created_at / 1000),
    park_name: r.park_name,
  }))

  return json({
    owner: {
      id: owner.id,
      display_name,
      dog_count,
      buddy_count,
    },
    dogs: dogs.map(d => ({
      id: d.id,
      name: d.name,
      breed: d.breed,
      photo_key: d.photo_url,
    })),
    recent_parks,
    recent_posts,
  })
}
