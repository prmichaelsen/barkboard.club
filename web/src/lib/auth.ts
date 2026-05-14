import { betterAuth } from 'better-auth'
import { magicLink } from 'better-auth/plugins'

// better-auth with Cloudflare D1.
// D1 is SQLite-compatible; better-auth accepts it directly via the
// database.db interface when type is 'sqlite'.
// Full email delivery wiring is a feature-wake concern; bootstrap logs
// magic-link URLs to the worker console.
export function createAuth(db: D1Database, secret?: string) {
  return betterAuth({
    secret: secret ?? 'dev-secret-change-in-prod',
    // @ts-expect-error — D1Database is SQLite-compatible; better-auth types
    // don't explicitly expose D1Database but the runtime interface matches.
    database: { db, type: 'sqlite' },
    emailAndPassword: {
      enabled: true,
    },
    plugins: [
      magicLink({
        sendMagicLink: async ({ email, url }: { email: string; url: string }) => {
          // Bootstrap: log only. Wire Resend or CF Email Worker in a feature wake.
          console.log(`[better-auth] Magic link for ${email}: ${url}`)
        },
      }),
    ],
  })
}

// Type helpers for server functions
export type Auth = ReturnType<typeof createAuth>
