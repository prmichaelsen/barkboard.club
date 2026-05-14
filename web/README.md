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

Live at: https://barkboard.club (and `bark-worker.michaelsenpatrick.workers.dev`)

## Brand

Palette source: `brand/palette-candidates/01-greens/palette.svg` · Tagline: **Earthy · Outdoors · Dog-park-ish · Growth.**

| Token | Hex | Role |
|---|---|---|
| `--color-forest` | `#2D6A4F` | Primary action (buttons, links) |
| `--color-trail` | `#40916C` | Primary hover |
| `--color-meadow` | `#52B788` | Secondary |
| `--color-clover` | `#95D5B2` | Accent |
| `--color-mist` | `#D8F3DC` | Surface / subtle background |
| `--color-bark` | `#1A3528` | Foreground text |
| `--color-air` | `#F8FFF9` | Page background |

Semantic aliases (`--color-bg`, `--color-fg`, `--color-primary`, `--color-surface`, `--color-muted`, `--color-border`) are defined in `src/index.css`. Legacy tokens (`--color-paw`, `--color-mud`, `--color-cloud`, `--color-bone`) alias to the new palette.
