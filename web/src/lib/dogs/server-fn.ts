// Server functions for dog data — SSR-safe, used by route loaders.
//
// Two exports:
//   Dog     — shared type (re-exported for consumers)
//   getDogs — createServerFn wrapper; call from CSR (makes HTTP POST to /_server)
//
// For SSR loaders, use a dynamic import of server-impl.server.ts instead:
//   const { getDogsFn } = await import('~/lib/dogs/server-impl.server')
//
// Rationale: TanStack Start's Vite plugin strips non-createServerFn exports from this
// file in the CLIENT bundle. Any plain function exported here will trigger a
// MISSING_EXPORT build error if statically imported by a route file.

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

export const getDogs = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Dog[]> => {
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
)
