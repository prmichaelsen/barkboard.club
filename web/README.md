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

Palette source: `brand/palette-candidates/05-final/palette.svg` · Tagline: **Earthy · Outdoors · Dog-park-ish · Growth.**

| Token | Hex | Role |
|---|---|---|
| `--color-forest` | `#2D6A4F` | Primary action (buttons, links) |
| `--color-trail` | `#40916C` | Primary hover |
| `--color-meadow` | `#52B788` | Secondary |
| `--color-clover` | `#95D5B2` | Accent |
| `--color-sky` | `#0EA5E9` | Tertiary — links/CTAs needing blue separation |
| `--color-bark` | `#1A3528` | Foreground text |
| `--color-amber` | `#78350F` | Warm contrast — warnings, destructive callouts |
| `--color-mud` | `#73867C` | Muted text |
| `--color-fur` | `#FEF3C7` | Warm surface — cards, tooltips, toast |
| `--color-bone` | `#DDE7E0` | Borders |
| `--color-cloud` | `#F8FFF9` | Page background |

Semantic aliases (`--color-bg`, `--color-fg`, `--color-primary`, `--color-primary-hover`, `--color-secondary`, `--color-accent`, `--color-tertiary`, `--color-muted`, `--color-border`, `--color-surface-warm`, `--color-surface-dark`) are defined in `src/index.css`. Legacy tokens (`--color-paw`, `--color-ink`) alias to forest and bark for backward compat.
