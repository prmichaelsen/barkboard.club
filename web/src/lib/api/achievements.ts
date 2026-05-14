// Achievements API route handler — FR19
// Handles:
//   GET /api/dogs/:dogId/achievements        — list achievements for a dog (public)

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

interface AchievementRow {
  id: string
  dog_id: string
  kind: string
  awarded_at: number
  metadata: string | null
}

export async function handleAchievementsRoute(
  request: Request,
  env: Env,
  _auth: Auth,
): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const db = env.BARK_DB

  // GET /api/dogs/:dogId/achievements — public, all or recent
  const match = path.match(/^\/api\/dogs\/([^/]+)\/achievements$/)
  if (match && request.method === 'GET') {
    const dogId = match[1]

    // Verify dog exists (public endpoint, no auth needed)
    const dog = await db
      .prepare('SELECT id FROM dogs WHERE id = ? AND archived = 0')
      .bind(dogId)
      .first<{ id: string }>()
    if (!dog) return json({ error: 'Dog not found' }, 404)

    const limit = Math.min(parseInt(url.searchParams.get('limit') ?? '6', 10), 100)

    const rows = await db
      .prepare(
        `SELECT id, dog_id, kind, awarded_at, metadata
         FROM dog_achievements
         WHERE dog_id = ?
         ORDER BY awarded_at DESC
         LIMIT ?`,
      )
      .bind(dogId, limit)
      .all<AchievementRow>()

    return json(rows.results)
  }

  return json({ error: 'Not found' }, 404)
}
