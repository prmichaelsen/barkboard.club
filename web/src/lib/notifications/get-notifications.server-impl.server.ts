// getNotificationsFn — plain async function implementation for SSR loaders.
// Route loaders call this directly when import.meta.env.SSR is true.
// See get-notifications.server-fn.ts for the createServerFn wrapper used during CSR.

import { getRequest } from '@tanstack/react-start/server'
import { createAuth } from '~/lib/auth'
import type { Env } from '~/worker'
import type { NotificationData } from './get-notifications.server-fn'

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000

export async function getNotificationsFn(limit?: number): Promise<NotificationData[]> {
  const env = globalThis.__env__ as Env | undefined
  if (!env?.BARK_DB) return []
  try {
    const auth = createAuth(env.BARK_DB, env.BETTER_AUTH_SECRET, env.MANDRILL_API_KEY)
    const request = getRequest()
    const session = await auth.api.getSession({ headers: request.headers })
    if (!session?.user) return []
    const effectiveLimit = Math.min(limit ?? 50, 100)
    const thirtyDaysAgo = Date.now() - THIRTY_DAYS_MS
    const rows = await env.BARK_DB
      .prepare(
        `SELECT id, kind, payload_json, created_at, read_at
         FROM user_notifications
         WHERE user_id = ? AND created_at >= ?
         ORDER BY created_at DESC
         LIMIT ?`
      )
      .bind(session.user.id, thirtyDaysAgo, effectiveLimit)
      .all<{
        id: string
        kind: string
        payload_json: string
        created_at: number
        read_at: number | null
      }>()
    return rows.results.map(r => {
      const payload = JSON.parse(r.payload_json) as Record<string, unknown>
      return {
        id: r.id,
        kind: r.kind,
        text: typeof payload.text === 'string' ? payload.text : '',
        payload_json: payload as Record<string, string>,
        created_at: r.created_at,
        read_at: r.read_at,
      }
    })
  } catch {
    return []
  }
}
