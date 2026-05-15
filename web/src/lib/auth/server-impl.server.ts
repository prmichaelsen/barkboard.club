// getAuthSessionFn — plain async function implementation for SSR loaders.
// Not processed by the createServerFn transform plugin (no createServerFn usage here).
//
// Route loaders call this directly when import.meta.env.SSR is true to bypass
// the Cloudflare Workers HTTP loop that createServerFn wrappers trigger.
// See server-fn.ts for the createServerFn wrapper used during CSR.

import { getRequest } from '@tanstack/react-start/server'
import { createAuth } from '~/lib/auth'
import type { Env } from '~/worker'
import type { AuthUser } from './server-fn'

export async function getAuthSessionFn(): Promise<AuthUser | null> {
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
