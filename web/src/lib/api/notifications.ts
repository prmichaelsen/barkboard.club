// Notifications API route handler
// Handles:
//   GET  /api/notifications                — user's notifications (last 30 days, paginated)
//   POST /api/notifications/read           — mark specific IDs as read
//   POST /api/notifications/read-all       — mark all unread as read
//   GET  /api/notifications/unread-count   — returns {count: N} for bell badge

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

export async function handleNotificationsRoute(
  request: Request,
  env: Env,
  auth: Auth,
): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const db = env.BARK_DB

  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return json({ error: 'Unauthorized' }, 401)
  const userId = session.user.id

  // GET /api/notifications/unread-count — bell badge
  if (request.method === 'GET' && path === '/api/notifications/unread-count') {
    // created_at stored as Date.now() (milliseconds) — compare in ms
    const thirtyDaysAgo = Date.now() - THIRTY_DAYS_MS
    const row = await db
      .prepare(
        `SELECT COUNT(*) as count FROM user_notifications
         WHERE user_id = ? AND read_at IS NULL AND created_at >= ?`,
      )
      .bind(userId, thirtyDaysAgo)
      .first<{ count: number }>()
    return json({ count: row?.count ?? 0 })
  }

  // GET /api/notifications — paginated list (last 30 days)
  if (request.method === 'GET' && path === '/api/notifications') {
    const limitParam = url.searchParams.get('limit')
    const beforeParam = url.searchParams.get('before')
    const limit = Math.min(parseInt(limitParam ?? '50', 10) || 50, 100)
    // created_at stored as Date.now() (milliseconds) — compare in ms
    const thirtyDaysAgo = Date.now() - THIRTY_DAYS_MS

    let rows
    if (beforeParam) {
      const beforeTs = parseInt(beforeParam, 10)
      rows = await db
        .prepare(
          `SELECT id, kind, payload_json, created_at, read_at
           FROM user_notifications
           WHERE user_id = ? AND created_at >= ? AND created_at < ?
           ORDER BY created_at DESC
           LIMIT ?`,
        )
        .bind(userId, thirtyDaysAgo, beforeTs, limit)
        .all<{
          id: string
          kind: string
          payload_json: string
          created_at: number
          read_at: number | null
        }>()
    } else {
      rows = await db
        .prepare(
          `SELECT id, kind, payload_json, created_at, read_at
           FROM user_notifications
           WHERE user_id = ? AND created_at >= ?
           ORDER BY created_at DESC
           LIMIT ?`,
        )
        .bind(userId, thirtyDaysAgo, limit)
        .all<{
          id: string
          kind: string
          payload_json: string
          created_at: number
          read_at: number | null
        }>()
    }

    const notifications = rows.results.map(r => {
      const payload = JSON.parse(r.payload_json) as Record<string, unknown>
      return {
        id: r.id,
        kind: r.kind,
        // text stored in payload at fanout write time; fallback to empty string for legacy rows
        text: typeof payload.text === 'string' ? payload.text : '',
        payload_json: payload,
        created_at: r.created_at,
        read_at: r.read_at,
      }
    })

    return json(notifications)
  }

  // POST /api/notifications/read — mark specific IDs read
  if (request.method === 'POST' && path === '/api/notifications/read') {
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return json({ error: 'Invalid JSON' }, 400)
    }
    const { ids } = body as { ids?: unknown }
    if (!Array.isArray(ids) || ids.length === 0) {
      return json({ error: 'ids must be a non-empty array' }, 400)
    }
    const validIds = ids.filter((id): id is string => typeof id === 'string')
    if (validIds.length === 0) return json({ error: 'No valid ids' }, 400)

    const now = Math.floor(Date.now() / 1000)
    const placeholders = validIds.map(() => '?').join(',')
    await db
      .prepare(
        `UPDATE user_notifications SET read_at = ?
         WHERE user_id = ? AND id IN (${placeholders}) AND read_at IS NULL`,
      )
      .bind(now, userId, ...validIds)
      .run()

    return json({ ok: true })
  }

  // POST /api/notifications/read-all — mark all unread read
  if (request.method === 'POST' && path === '/api/notifications/read-all') {
    const now = Math.floor(Date.now() / 1000)
    await db
      .prepare(
        `UPDATE user_notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL`,
      )
      .bind(now, userId)
      .run()
    return json({ ok: true })
  }

  return json({ error: 'Not found' }, 404)
}
