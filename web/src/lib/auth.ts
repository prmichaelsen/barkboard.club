import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { drizzle } from 'drizzle-orm/d1'
import { magicLink } from 'better-auth/plugins'
import * as authSchema from './auth-schema'

// better-auth with Cloudflare D1 via Drizzle.
//
// Email delivery: Mandrill transactional email (direct REST, no SDK).
// MANDRILL_API_KEY must be set as a Cloudflare Worker secret:
//   wrangler secret put MANDRILL_API_KEY
//
// Falls back to console.log when key is absent (dev/staging, or before the
// originator has set the secret). Magic links appear in the worker log.
//
// NOTE: baseURL must be explicit. Without it, better-auth tries to auto-detect
// from the request at runtime, which is fragile in CF Workers and causes
// non-deterministic cookie names and trusted-origin lists. The explicit URL
// ensures __Secure- cookie prefix, correct origin validation for sign-out,
// and stable session cookie names across all auth operations.
export function createAuth(db: D1Database, secret?: string, mandrillApiKey?: string) {
  const drizzleDb = drizzle(db)
  return betterAuth({
    baseURL: 'https://barkboard.club',
    secret: secret ?? 'dev-secret-change-in-prod',
    database: drizzleAdapter(drizzleDb, {
      provider: 'sqlite',
      schema: authSchema,
    }),
    emailAndPassword: {
      enabled: true,
    },
    plugins: [
      magicLink({
        sendMagicLink: async ({ email, url }: { email: string; url: string }) => {
          if (!mandrillApiKey) {
            // Dev mode: log magic link to worker console so it can be used directly.
            console.log(`[bark][magic-link][dev] ${email} → ${url}`)
            return
          }

          const emailHtml = `
            <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">
              <p style="font-size:48px;margin:0 0 16px">🐾</p>
              <h1 style="font-size:24px;font-weight:800;color:#1a1a1a;margin:0 0 8px">
                Sign in to barkboard
              </h1>
              <p style="color:#666;margin:0 0 24px;font-size:15px">
                Click the button below to sign in. Link expires in 10 minutes.
              </p>
              <a href="${url}"
                 style="display:inline-block;padding:12px 28px;background:#d97706;color:#fff;font-weight:700;border-radius:999px;text-decoration:none;font-size:15px">
                Sign in to barkboard
              </a>
              <p style="margin-top:24px;font-size:12px;color:#aaa">
                If you didn't request this, you can safely ignore it.
              </p>
            </div>
          `

          const res = await fetch('https://mandrillapp.com/api/1.0/messages/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              key: mandrillApiKey,
              message: {
                html: emailHtml,
                subject: 'Sign in to barkboard',
                from_email: 'noreply@barkboard.club',
                from_name: 'barkboard',
                to: [{ email, type: 'to' }],
                important: true,
                track_opens: true,
                track_clicks: true,
                auto_text: true,
              },
            }),
          })

          if (!res.ok) {
            const body = await res.text()
            console.error('[bark][magic-link] Mandrill error:', res.status, body)
            throw new Error('Failed to send magic link email')
          }
        },
      }),
    ],
  })
}

// Type helpers for server functions
export type Auth = ReturnType<typeof createAuth>
