# barkboard

Dog-park social app. Profiles are dogs, not humans. Parks have live
heatmaps. Friends "sniff" each other via invite links and QR codes.

Live at **[barkboard.club](https://barkboard.club)**.

## Stack

- **Frontend** — TanStack Start + Router + Query, React 19, Tailwind v4
- **Runtime** — Cloudflare Workers + D1 + R2
- **Auth** — [better-auth](https://better-auth.com) (magic-link primary,
  email/password secondary)
- **Email** — Mandrill (direct REST)

## Layout

```
web/        TanStack Start app (worker entry, routes, components, tests)
brand/      Palette, logo source, marketing assets
state/      Reference data (e.g. site copy)
```

The app lives in `web/`. See [web/README.md](web/README.md) for the
deeper tour — stack details, secrets, brand palette.

## Run locally

```
cd web
pnpm install
pnpm dev
```

Dev mode logs magic links to the console instead of emailing them, so
no Mandrill key is required to sign in locally.

## Deploy

```
cd web
pnpm build
pnpm wrangler deploy
```

Cloudflare bindings are declared in [web/wrangler.jsonc](web/wrangler.jsonc).
Secrets (`BETTER_AUTH_SECRET`, `MANDRILL_API_KEY`) are set via
`wrangler secret put`.

## License

MIT — see [LICENSE](LICENSE).
