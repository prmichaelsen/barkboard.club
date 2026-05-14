// getAuthSession — SSR-safe server function for reading the current session.
// Used by the root route's beforeLoad to populate context.initialUser,
// enabling SSR auth gates and eliminating client-side auth flashes.

import { createServerFn } from '@tanstack/react-start'
import { getWebRequest } from '@tanstack/react-start/server'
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
      const request = getWebRequest()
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
