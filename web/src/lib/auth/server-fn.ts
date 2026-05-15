// Server functions for auth — SSR-safe, used by route loaders.
//
// Two exports:
//   AuthUser     — shared type (re-exported for consumers)
//   getAuthSession — createServerFn wrapper; call from CSR (makes HTTP POST to /_server)
//
// For SSR loaders, use a dynamic import of server-impl.server.ts instead:
//   const { getAuthSessionFn } = await import('~/lib/auth/server-impl.server')
//
// Rationale: TanStack Start's Vite plugin strips non-createServerFn exports from this
// file in the CLIENT bundle. Any plain function exported here will trigger a
// MISSING_EXPORT build error if statically imported by a route file.

import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { createAuth } from '~/lib/auth'
import type { Env } from '~/worker'

export interface AuthUser {
  id: string
  email: string
  name: string
  image?: string | null
}

export const getAuthSession = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AuthUser | null> => {
    const env = globalThis.__env__ as Env | undefined
    if (!env?.BARK_DB) return null
    try {
      const auth = createAuth(env.BARK_DB, env.BETTER_AUTH_SECRET, env.MANDRILL_API_KEY)
      const request = getRequest()
      const session = await auth.api.getSession({ headers: request.headers })
      if (!session?.user) return null
      return {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
        image: session.user.image ?? null,
      }
    } catch {
      return null
    }
  }
)
