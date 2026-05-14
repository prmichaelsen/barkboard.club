// Parks API route handler — FR5 (hand-curated parks)
// Handles:
//   GET  /api/parks         — list all parks (public)
//   POST /api/parks         — add a park (auth required, 1/user/7d rate limit)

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

  // GET /api/parks — public, returns all parks ordered by name
  if (request.method === 'GET' && path === '/api/parks') {
    const result = await db
      .prepare(
        'SELECT id, name, address_text, lat, lng, notes, created_at FROM parks ORDER BY name ASC',
      )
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

  return json({ error: 'Method not allowed' }, 405)
}
