// Custom Cloudflare Worker entry for barkboard.club
// Wraps TanStack Start's default entry to expose Cloudflare bindings
// to server functions via globalThis.__env__.
// Auth requests (/api/auth/*) are intercepted and handled by better-auth.

import serverEntry from '@tanstack/react-start/server-entry'
import { createAuth } from '~/lib/auth'

export interface Env {
  BARK_DB: D1Database
  BARK_PHOTOS: R2Bucket
  BETTER_AUTH_SECRET?: string
  RESEND_API_KEY?: string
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

    // Route /api/auth/* to better-auth
    const url = new URL(request.url)
    if (url.pathname.startsWith('/api/auth')) {
      const auth = createAuth(env.BARK_DB, env.BETTER_AUTH_SECRET, env.RESEND_API_KEY)
      return auth.handler(request)
    }

    return serverEntry.fetch(request)
  },
}
