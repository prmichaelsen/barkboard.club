// Custom Cloudflare Worker entry for barkboard.club
// Wraps TanStack Start's default entry to expose Cloudflare bindings
// to server functions via globalThis.__env__.
// Auth requests (/api/auth/*) are intercepted and handled by better-auth.

import serverEntry from '@tanstack/react-start/server-entry'
import { createAuth } from '~/lib/auth'
import { handleDogsRoute } from '~/lib/api/dogs'
import { handleParksRoute } from '~/lib/api/parks'
import { handleSniffRoute } from '~/lib/api/sniff-handler'

export interface Env {
  BARK_DB: D1Database
  BARK_PHOTOS: R2Bucket
  BETTER_AUTH_SECRET?: string
  MANDRILL_API_KEY?: string
}

declare global {
  // Module-scope env set before each request so server functions can read it.
  // Safe in Cloudflare Workers: each request runs synchronously in the same isolate.
  // eslint-disable-next-line no-var
  var __env__: Env | undefined
}

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    globalThis.__env__ = env

    const url = new URL(request.url)
    const auth = createAuth(env.BARK_DB, env.BETTER_AUTH_SECRET, env.MANDRILL_API_KEY)

    // Route /api/auth/* to better-auth
    if (url.pathname.startsWith('/api/auth')) {
      return auth.handler(request)
    }

    // Route /api/dogs/* and /api/invites/* to dogs handler (FR3, FR4, FR6)
    if (url.pathname.startsWith('/api/dogs') || url.pathname.startsWith('/api/invites')) {
      return handleDogsRoute(request, env, auth)
    }

    // Route /api/parks/* to parks handler
    if (url.pathname.startsWith('/api/parks')) {
      return handleParksRoute(request, env, auth)
    }

    // Route /api/sniff/* to sniff handler (FR7)
    if (url.pathname.startsWith('/api/sniff')) {
      return handleSniffRoute(request, env, auth)
    }

    return serverEntry.fetch(request)
  },
}
