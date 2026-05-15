// getDogsFn — plain async function implementation for SSR loaders.
// Not processed by the createServerFn transform plugin (no createServerFn usage here).
//
// Route loaders call this directly when import.meta.env.SSR is true to bypass
// the Cloudflare Workers HTTP loop that createServerFn wrappers trigger.
// See server-fn.ts for the createServerFn wrapper used during CSR.

import { getRequest } from '@tanstack/react-start/server'
import { createAuth } from '~/lib/auth'
import type { Env } from '~/worker'
import type { Dog } from './server-fn'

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
