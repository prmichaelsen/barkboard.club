// Smoketest endpoint — mint a magic-link token for smoketest@barkboard.club without sending email.
// Also provides /seed-dog to create a test dog on the authenticated user's account.
// Secret-gated. Only reachable with X-Smoketest-Secret header matching env.SMOKETEST_SECRET.
// Used by bark-smoke-tester track to authenticate as a real user against production.

import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { drizzle } from 'drizzle-orm/d1'
import { magicLink } from 'better-auth/plugins'
import * as authSchema from '~/lib/auth-schema'
import type { Auth } from '~/lib/auth'

const SMOKETEST_EMAIL = 'smoketest@barkboard.club'

export interface SmoketestEnv {
  BARK_DB: D1Database
  SMOKETEST_SECRET?: string
  BETTER_AUTH_SECRET?: string
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export async function handleSmoketestRoute(
  request: Request,
  env: SmoketestEnv,
): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 })
  }

  // Secret gate — 503 if secret not yet wired; 401 if wrong header value
  if (!env.SMOKETEST_SECRET) {
    return json({ error: 'smoketest not configured' }, 503)
  }
  const providedSecret = request.headers.get('X-Smoketest-Secret')
  if (providedSecret !== env.SMOKETEST_SECRET) {
    return json({ error: 'Unauthorized' }, 401)
  }

  let body: { email?: string }
  try {
    body = await request.json()
  } catch {
    return json({ error: 'Invalid JSON' }, 400)
  }

  if (body.email !== SMOKETEST_EMAIL) {
    return json({ error: 'Forbidden' }, 403)
  }

  // Create a URL-capturing auth instance — sendMagicLink stores the URL instead of emailing it
  let capturedUrl: string | null = null

  const auth = betterAuth({
    secret: env.BETTER_AUTH_SECRET ?? 'dev-secret-change-in-prod',
    database: drizzleAdapter(drizzle(env.BARK_DB), {
      provider: 'sqlite',
      schema: authSchema,
    }),
    plugins: [
      magicLink({
        sendMagicLink: async ({ url }: { email: string; url: string }) => {
          capturedUrl = url
        },
      }),
    ],
  })

  try {
    await auth.api.signInMagicLink({
      headers: request.headers as HeadersInit,
      body: { email: SMOKETEST_EMAIL, callbackURL: '/' },
    })
  } catch {
    // better-auth may throw — capturedUrl is still populated if token was minted
  }

  if (!capturedUrl) {
    return json({ error: 'Failed to mint magic link' }, 500)
  }

  let token = ''
  try {
    const parsed = new URL(capturedUrl)
    token = parsed.searchParams.get('token') ?? ''
  } catch {
    token = capturedUrl
  }

  return json({ token, url: capturedUrl })
}

// ─── Seed-dog endpoint ────────────────────────────────────────────────────────
// POST /api/_smoketest/seed-dog
// Creates a test dog "Biscuit" on the authenticated user's account.
// Requires both SMOKETEST_SECRET header and an active session.
// Returns { dogId: string }.

export async function handleSeedDogRoute(
  request: Request,
  env: SmoketestEnv,
  auth: Auth,
): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 })
  }

  // Secret gate
  if (!env.SMOKETEST_SECRET) {
    return json({ error: 'smoketest not configured' }, 503)
  }
  const providedSecret = request.headers.get('X-Smoketest-Secret')
  if (providedSecret !== env.SMOKETEST_SECRET) {
    return json({ error: 'Unauthorized' }, 401)
  }

  // Session gate
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) {
    return json({ error: 'Unauthorized — no session' }, 401)
  }
  const userId = session.user.id

  // Create dog
  const dogId = crypto.randomUUID()
  const now = Date.now()
  await env.BARK_DB
    .prepare(
      `INSERT INTO dogs (id, owner_user_id, name, breed, photo_url, archived, created_at)
       VALUES (?, ?, 'Biscuit', 'Mixed', NULL, 0, ?)
       ON CONFLICT (id) DO NOTHING`,
    )
    .bind(dogId, userId, now)
    .run()

  return json({ dogId })
}
