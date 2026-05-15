// Server function: fetch unread notification count for bell badge — SSR-safe.
//
// For SSR loaders, use a dynamic import of get-unread-count.server-impl.server.ts instead:
//   const { getUnreadCountFn } = await import('~/lib/notifications/get-unread-count.server-impl.server')

import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { createAuth } from '~/lib/auth'
import type { Env } from '~/worker'

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000

export const getUnreadCount = createServerFn({ method: 'GET' }).handler(
  async (): Promise<number> => {
    const env = globalThis.__env__ as Env | undefined
    if (!env?.BARK_DB) return 0
    try {
      const auth = createAuth(env.BARK_DB, env.BETTER_AUTH_SECRET, env.MANDRILL_API_KEY)
      const request = getRequest()
      const session = await auth.api.getSession({ headers: request.headers })
      if (!session?.user) return 0
      const thirtyDaysAgo = Date.now() - THIRTY_DAYS_MS
      const row = await env.BARK_DB
        .prepare(
          `SELECT COUNT(*) as count FROM user_notifications
           WHERE user_id = ? AND read_at IS NULL AND created_at >= ?`
        )
        .bind(session.user.id, thirtyDaysAgo)
        .first<{ count: number }>()
      return row?.count ?? 0
    } catch {
      return 0
    }
  }
)
