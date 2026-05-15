// getMePrefsFn — plain async function implementation for SSR loaders.
// Route loaders call this directly when import.meta.env.SSR is true.
// See get-me.server-fn.ts for the createServerFn wrapper used during CSR.

import { getRequest } from '@tanstack/react-start/server'
import { createAuth } from '~/lib/auth'
import type { Env } from '~/worker'
import type { UserPrefs } from './get-me.server-fn'

export async function getMePrefsFn(): Promise<UserPrefs> {
  const env = globalThis.__env__ as Env | undefined
  if (!env?.BARK_DB) return { email_buddy_checkins: false, email_park_conditions: false }
  const auth = createAuth(env.BARK_DB, env.BETTER_AUTH_SECRET, env.MANDRILL_API_KEY)
  const request = getRequest()
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return { email_buddy_checkins: false, email_park_conditions: false }
  const row = await env.BARK_DB
    .prepare('SELECT email_buddy_checkins, email_park_conditions FROM user WHERE id = ?')
    .bind(session.user.id)
    .first<{ email_buddy_checkins: number; email_park_conditions: number }>()
  if (!row) return { email_buddy_checkins: false, email_park_conditions: false }
  return {
    email_buddy_checkins: !!row.email_buddy_checkins,
    email_park_conditions: !!row.email_park_conditions,
  }
}
