// Custom Cloudflare Worker entry for barkboard.club
// Wraps TanStack Start's default entry to expose Cloudflare bindings
// to server functions via globalThis.__env__.
// Auth requests (/api/auth/*) are intercepted and handled by better-auth.

import serverEntry from '@tanstack/react-start/server-entry'
import { createAuth } from '~/lib/auth'
import { handleDogsRoute } from '~/lib/api/dogs'
import { handleParksRoute } from '~/lib/api/parks'
import { handleSniffRoute } from '~/lib/api/sniff-handler'
import { handleCheckinsRoute } from '~/lib/api/checkins'
import { handleReportsRoute } from '~/lib/api/reports'
import { handlePostsRoute } from '~/lib/api/posts'
import { handlePhotosRoute, handlePhotosServeRoute } from '~/lib/api/photos'
import { handleBarkBuddiesRoute } from '~/lib/api/bark-buddies'
import { handleSocialRoute } from '~/lib/api/social'
import { handleAchievementsRoute } from '~/lib/api/achievements'
import { handleSmoketestRoute, handleSeedDogRoute } from '~/lib/api/smoketest'
import { handleNotificationsRoute } from '~/lib/api/notifications'
import { handleParkFavoritesRoute } from '~/lib/api/park-favorites'
import { handleMeRoute } from '~/lib/api/me'
import { handleProfileRoute } from '~/lib/api/profile'

export interface Env {
  BARK_DB: D1Database
  BARK_PHOTOS: R2Bucket
  BETTER_AUTH_SECRET?: string
  MANDRILL_API_KEY?: string
  ANTHROPIC_API_KEY?: string
  SMOKETEST_SECRET?: string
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

    // POST /api/auth/sign-out: better-auth's body parser requires Content-Type: application/json
    // with a non-empty body (global allowedMediaTypes: ["application/json"] in better-call router).
    // Without it: 415 (no Content-Type) or 500 (empty body with Content-Type set).
    // Patch the request here so all callers work regardless of what headers they send.
    if (url.pathname === '/api/auth/sign-out' && request.method === 'POST') {
      const headers = new Headers(request.headers)
      headers.set('Content-Type', 'application/json')
      const patched = new Request(request.url, { method: 'POST', headers, body: '{}' })
      return auth.handler(patched)
    }

    // Route /api/auth/* to better-auth
    if (url.pathname.startsWith('/api/auth')) {
      return auth.handler(request)
    }

    // Route social sub-routes — must come before dogs + posts catch-alls (FR17):
    //   GET  /api/dogs/:dogId/barkboard
    //   GET  /api/posts/:postId         (single post with counts)
    //   POST /api/posts/:postId/rebark|quote-rebark|yip|woof
    //   DELETE /api/posts/:postId/woof
    if (
      url.pathname.match(/^\/api\/dogs\/[^/]+\/barkboard$/) ||
      url.pathname.match(/^\/api\/posts\/[^/]+\/(rebark|quote-rebark|yip|woof)$/) ||
      (url.pathname.match(/^\/api\/posts\/[^/]+$/) && request.method === 'GET')
    ) {
      return handleSocialRoute(request, env, auth)
    }

    // Route /api/dogs/:dogId/* sub-routes — must come before dogs catch-all (FR18, FR19, FR10)
    if (url.pathname.match(/^\/api\/dogs\/[^/]+\/checkins/)) {
      return handleCheckinsRoute(request, env, auth)
    }
    if (url.pathname.match(/^\/api\/dogs\/[^/]+\/achievements/)) {
      return handleAchievementsRoute(request, env, auth)
    }
    if (url.pathname.match(/^\/api\/dogs\/[^/]+\/posts/)) {
      return handlePostsRoute(request, env, auth)
    }

    // Route /api/dogs/* and /api/invites/* to dogs handler (FR3, FR4, FR6)
    if (url.pathname.startsWith('/api/dogs') || url.pathname.startsWith('/api/invites')) {
      return handleDogsRoute(request, env, auth)
    }

    // Route /api/parks/:parkId/checkins to checkins handler (FR8) — must come before parks catch-all
    if (url.pathname.match(/^\/api\/parks\/[^/]+\/checkins/)) {
      return handleCheckinsRoute(request, env, auth)
    }

    // Route /api/parks/:parkId/reports to reports handler (FR9) — must come before parks catch-all
    if (url.pathname.match(/^\/api\/parks\/[^/]+\/reports/)) {
      return handleReportsRoute(request, env, auth)
    }

    // Route /api/parks/:id/favorite — Phase 3 (must come before parks catch-all)
    if (url.pathname.match(/^\/api\/parks\/[^/]+\/favorite$/) &&
        ['GET', 'POST', 'DELETE'].includes(request.method)) {
      return handleParkFavoritesRoute(request, env, auth)
    }

    // Route /api/parks/* to parks handler
    if (url.pathname.startsWith('/api/parks')) {
      return handleParksRoute(request, env, auth)
    }

    // Route /api/sniff/* to sniff handler (FR7)
    if (url.pathname.startsWith('/api/sniff')) {
      return handleSniffRoute(request, env, auth)
    }

    // Route /api/checkins/* to checkins handler (FR8)
    if (url.pathname.startsWith('/api/checkins')) {
      return handleCheckinsRoute(request, env, auth)
    }

    // Route /api/reports/* to reports handler (FR9)
    if (url.pathname.startsWith('/api/reports')) {
      return handleReportsRoute(request, env, auth)
    }

    // Route /api/posts/* to posts handler (FR10)
    if (url.pathname.startsWith('/api/posts')) {
      return handlePostsRoute(request, env, auth)
    }

    // Route /photos/* to public photo serving (no auth) — R2 Worker proxy
    if (url.pathname.startsWith('/photos/') && request.method === 'GET') {
      return handlePhotosServeRoute(request, env)
    }

    // Route /api/photos/* to photos handler (FR11)
    if (url.pathname.startsWith('/api/photos')) {
      return handlePhotosRoute(request, env, auth)
    }

    // Route /api/bark-buddies/* to bark-buddies handler (FR16)
    if (url.pathname.startsWith('/api/bark-buddies')) {
      return handleBarkBuddiesRoute(request, env, auth)
    }

    // Route /api/_smoketest/* — secret-gated test auth endpoint (no production users affected)
    if (url.pathname === '/api/_smoketest/seed-dog') {
      return handleSeedDogRoute(request, env, auth)
    }
    if (url.pathname.startsWith('/api/_smoketest')) {
      return handleSmoketestRoute(request, env)
    }

    // Route /api/notifications/* — Phase 1
    if (url.pathname.startsWith('/api/notifications')) {
      return handleNotificationsRoute(request, env, auth)
    }

    // Route /api/me — user notification preferences (GET + PATCH)
    if (url.pathname === '/api/me' && ['GET', 'PATCH'].includes(request.method)) {
      return handleMeRoute(request, env, auth)
    }

    // Route /api/profile/:ownerId — public owner profile (GET, no auth required)
    if (url.pathname.match(/^\/api\/profile\/[^/]+$/) && request.method === 'GET') {
      return handleProfileRoute(request, env, auth)
    }

    // Server-side auth guard for /me/* routes — redirects unauthenticated requests
    // to /signin before SSR runs. TanStack Router's beforeLoad fires client-side
    // after SSR hydration; this guard ensures Playwright (and real browsers on cold
    // navigation) receive an HTTP 302 rather than a page render.
    if (url.pathname.startsWith('/me/') || url.pathname === '/me') {
      const session = await auth.api.getSession({ headers: request.headers })
      if (!session?.user) {
        const signinUrl = new URL('/signin', request.url)
        signinUrl.searchParams.set('redirect', url.pathname + url.search)
        return Response.redirect(signinUrl.toString(), 302)
      }
    }

    return serverEntry.fetch(request)
  },
}
