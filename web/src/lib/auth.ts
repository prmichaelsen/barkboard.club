import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { drizzle } from 'drizzle-orm/d1'
import { magicLink } from 'better-auth/plugins'
import { Resend } from 'resend'

// better-auth with Cloudflare D1 via Drizzle.
//
// Email delivery: Resend transactional email.
// RESEND_API_KEY must be set as a Cloudflare Worker secret:
//   wrangler secret put RESEND_API_KEY
//
// Falls back to console.log when key is absent (dev/staging, or before the
// originator has set the secret). Magic links appear in the worker log.
export function createAuth(db: D1Database, secret?: string, resendApiKey?: string) {
  const drizzleDb = drizzle(db)
  return betterAuth({
    secret: secret ?? 'dev-secret-change-in-prod',
    database: drizzleAdapter(drizzleDb, {
      provider: 'sqlite',
    }),
    emailAndPassword: {
      enabled: true,
    },
    plugins: [
      magicLink({
        sendMagicLink: async ({ email, url }: { email: string; url: string }) => {
          if (!resendApiKey) {
            // Dev mode: log magic link to worker console so it can be used directly.
            console.log(`[bark][magic-link][dev] ${email} → ${url}`)
            return
          }

          const resend = new Resend(resendApiKey)
          const { error } = await resend.emails.send({
            from: 'barkboard <noreply@barkboard.club>',
            to: email,
            subject: '🐾 Your barkboard magic link',
            html: `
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
            `,
          })

          if (error) {
            console.error('[bark][magic-link] Resend error:', error)
            throw new Error('Failed to send magic link email')
          }
        },
      }),
    ],
  })
}

// Type helpers for server functions
export type Auth = ReturnType<typeof createAuth>
