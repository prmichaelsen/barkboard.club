# barkboard — bark-worker

Dog-park social app. Profiles are dogs. Parks have live heatmaps. Friends "sniff" each other via invite links and QR codes.

## Stack

- TanStack Start + TanStack Router + TanStack Query + React 19 + Tailwind v4
- Cloudflare Workers + D1 (`BARK_DB`) + R2 (`BARK_PHOTOS`)
- better-auth (magic-link primary, email/password secondary)
- Mandrill transactional email (direct REST — no SDK)

## Email

Magic-link delivery uses Mandrill via direct POST to `https://mandrillapp.com/api/1.0/messages/send`.
From address: `noreply@barkboard.club` — requires SPF + DKIM on `barkboard.club` in Cloudflare DNS.

## Secrets

Set via `wrangler secret put`:

```
wrangler secret put BETTER_AUTH_SECRET
wrangler secret put MANDRILL_API_KEY
```

Dev mode (no secrets set): magic links are logged to `wrangler tail` instead of emailed.

## Deploy

```
pnpm build && wrangler deploy
```

Live at: https://bark-worker.michaelsenpatrick.workers.dev (workers.dev)  
Production: `barkboard.club` — DNS record pending at Cloudflare zone.
