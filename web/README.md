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

| Name | Hex | Token |
|---|---|---|
| Forest | `#2D6A4F` | `--color-primary` |
| Trail | `#40916C` | `--color-primary-hover` |
| Meadow | `#52B788` | `--color-secondary` |
| Clover | `#95D5B2` | `--color-accent` |
| Sky | `#0EA5E9` | `--color-sky` (tertiary) |
| Bark | `#1A3528` | `--color-fg` |
| Amber | `#78350F` | `--color-amber` |
| Mud | `#73867C` | `--color-muted` |
| Fur | `#FEF3C7` | `--color-fur` |
| Bone | `#DDE7E0` | `--color-border` |
| Cloud | `#F8FFF9` | `--color-bg` |

Semantic aliases (`--color-bg`, `--color-fg`, `--color-primary`, `--color-primary-hover`, `--color-secondary`, `--color-accent`, `--color-tertiary`, `--color-muted`, `--color-border`, `--color-surface-warm`, `--color-surface-dark`) are defined in `src/index.css`. Legacy tokens (`--color-paw`, `--color-ink`) alias to forest and bark for backward compat.
