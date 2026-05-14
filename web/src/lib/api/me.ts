// Me API route handler
// Handles:
//   GET  /api/me   → { email_buddy_checkins: boolean, email_park_conditions: boolean }
//   PATCH /api/me  → partial update, same shape

import type { Auth } from '~/lib/auth'

export interface Env {
  BARK_DB: D1Database
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      // User preferences are personalized — never cache at browser or edge.
      'Cache-Control': 'no-store',
    },
  })
}

interface MeRow {
  email_buddy_checkins: number
  email_park_conditions: number
}

interface MePatch {
  email_buddy_checkins?: unknown
  email_park_conditions?: unknown
}

export async function handleMeRoute(
  request: Request,
  env: Env,
  auth: Auth,
): Promise<Response> {
  const db = env.BARK_DB

  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return json({ error: 'Unauthorized' }, 401)
  const userId = session.user.id

  // GET /api/me
  if (request.method === 'GET') {
    const row = await db
      .prepare(
        `SELECT email_buddy_checkins, email_park_conditions FROM "user" WHERE id = ?`,
      )
      .bind(userId)
      .first<MeRow>()

    if (!row) return json({ error: 'User not found' }, 404)

    return json({
      email_buddy_checkins: row.email_buddy_checkins === 1,
      email_park_conditions: row.email_park_conditions === 1,
    })
  }

  // PATCH /api/me — partial update
  if (request.method === 'PATCH') {
    let body: MePatch
    try {
      body = (await request.json()) as MePatch
    } catch {
      return json({ error: 'Invalid JSON' }, 400)
    }

    const allowed = ['email_buddy_checkins', 'email_park_conditions'] as const
    const updates: string[] = []
    const values: (number | string)[] = []

    for (const field of allowed) {
      if (field in body) {
        const v = body[field]
        if (typeof v !== 'boolean' && v !== 0 && v !== 1) {
          return json({ error: `${field} must be a boolean` }, 400)
        }
        updates.push(`${field} = ?`)
        values.push(v ? 1 : 0)
      }
    }

    if (updates.length === 0) {
      return json({ error: 'No valid fields to update' }, 400)
    }

    values.push(userId)
    await db
      .prepare(`UPDATE "user" SET ${updates.join(', ')} WHERE id = ?`)
      .bind(...values)
      .run()

    const updated = await db
      .prepare(
        `SELECT email_buddy_checkins, email_park_conditions FROM "user" WHERE id = ?`,
      )
      .bind(userId)
      .first<MeRow>()

    if (!updated) return json({ error: 'User not found' }, 404)

    return json({
      email_buddy_checkins: updated.email_buddy_checkins === 1,
      email_park_conditions: updated.email_park_conditions === 1,
    })
  }

  return json({ error: 'Method not allowed' }, 405)
}
