// Park favorites API — Phase 3
// POST   /api/parks/:id/favorite   — upsert (user_id, park_id)
// DELETE /api/parks/:id/favorite   — delete row
// GET    /api/parks/:id/favorite   — returns {favorited: bool}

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

export async function handleParkFavoritesRoute(
  request: Request,
  env: Env,
  auth: Auth,
): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const db = env.BARK_DB

  // All routes are auth-gated
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return json({ error: 'Unauthorized' }, 401)
  const userId = session.user.id

  // Extract parkId from path /api/parks/:id/favorite
  const match = path.match(/^\/api\/parks\/([^/]+)\/favorite$/)
  if (!match) return json({ error: 'Not found' }, 404)
  const parkId = match[1]

  // Verify park exists
  const park = await db
    .prepare('SELECT id FROM parks WHERE id = ?')
    .bind(parkId)
    .first<{ id: string }>()
  if (!park) return json({ error: 'Park not found' }, 404)

  // GET /api/parks/:id/favorite — check if user has favorited this park
  if (request.method === 'GET') {
    const row = await db
      .prepare('SELECT 1 FROM user_park_favorites WHERE user_id = ? AND park_id = ?')
      .bind(userId, parkId)
      .first()
    return json({ favorited: row !== null })
  }

  // POST /api/parks/:id/favorite — upsert favorite
  if (request.method === 'POST') {
    const now = Date.now()
    await db
      .prepare(
        'INSERT OR IGNORE INTO user_park_favorites (user_id, park_id, favorited_at) VALUES (?, ?, ?)',
      )
      .bind(userId, parkId, now)
      .run()
    return json({ favorited: true })
  }

  // DELETE /api/parks/:id/favorite — remove favorite
  if (request.method === 'DELETE') {
    await db
      .prepare('DELETE FROM user_park_favorites WHERE user_id = ? AND park_id = ?')
      .bind(userId, parkId)
      .run()
    return json({ favorited: false })
  }

  return json({ error: 'Method not allowed' }, 405)
}
