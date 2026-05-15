// Server function: fetch current user's notification preferences — SSR-safe.
//
// Two exports:
//   getMePrefsFn  — plain async function; call directly from SSR loaders
//   getMePrefs    — createServerFn wrapper; call from CSR (makes HTTP POST to /_server)

import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { createAuth } from '~/lib/auth'
import type { Env } from '~/worker'

export interface UserPrefs {
  email_buddy_checkins: boolean
  email_park_conditions: boolean
}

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

export const getMePrefs = createServerFn({ method: 'GET' }).handler(getMePrefsFn)
