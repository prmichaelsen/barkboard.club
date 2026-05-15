// Server functions for dog data — SSR-safe, used by route loaders.
//
// Two exports:
//   getDogsFn  — plain async function; call directly from SSR loaders
//   getDogs    — createServerFn wrapper; call from CSR (makes HTTP POST to /_server)
//
// See ~/lib/auth/server-fn.ts for the rationale on the SSR/CSR split.

import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { createAuth } from '~/lib/auth'
import type { Env } from '~/worker'

export interface Dog {
  id: string
  name: string
  breed: string | null
  age_years: number | null
  bio: string | null
  favorite_toy: string | null
  favorite_activity: string | null
  photo_url: string | null
  allow_rebarks: 0 | 1
  archived: 0 | 1
  created_at: number
}

export async function getDogsFn(): Promise<Dog[]> {
  const env = globalThis.__env__ as Env | undefined
  if (!env?.BARK_DB) return []
  const auth = createAuth(env.BARK_DB, env.BETTER_AUTH_SECRET, env.MANDRILL_API_KEY)
  const request = getRequest()
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return []
  const result = await env.BARK_DB
    .prepare(
      'SELECT * FROM dogs WHERE owner_user_id = ? AND archived = 0 ORDER BY created_at ASC'
    )
    .bind(session.user.id)
    .all()
  return result.results as unknown as Dog[]
}

export const getDogs = createServerFn({ method: 'GET' }).handler(getDogsFn)
