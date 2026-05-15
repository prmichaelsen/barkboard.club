// getUnreadCountFn — plain async function implementation for SSR loaders.
// Route loaders call this directly when import.meta.env.SSR is true.
// See get-unread-count.server-fn.ts for the createServerFn wrapper used during CSR.

import { getRequest } from '@tanstack/react-start/server'
import { createAuth } from '~/lib/auth'
import type { Env } from '~/worker'

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000

export async function getUnreadCountFn(): Promise<number> {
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
