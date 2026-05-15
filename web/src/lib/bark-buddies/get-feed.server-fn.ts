// Server function: fetch bark-buddies feed — SSR-safe.
//
// For SSR loaders, use a dynamic import of get-feed.server-impl.server.ts instead:
//   const { getBarkBuddiesFeedFn } = await import('~/lib/bark-buddies/get-feed.server-impl.server')

import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { createAuth } from '~/lib/auth'
import type { Env } from '~/worker'

export interface BuddyCheckinData {
  id: string
  dog_id: string
  park_id: string
  arrived_at: number
  departed_at: number | null
  eta_label: string
  vibe_note: string | null
  dog_name: string
  dog_breed: string | null
  dog_photo_url: string | null
  park_name: string
}

export const getBarkBuddiesFeed = createServerFn({ method: 'GET' }).handler(
  async (): Promise<BuddyCheckinData[]> => {
    const env = globalThis.__env__ as Env | undefined
    if (!env?.BARK_DB) return []
    try {
      const auth = createAuth(env.BARK_DB, env.BETTER_AUTH_SECRET, env.MANDRILL_API_KEY)
      const request = getRequest()
      const session = await auth.api.getSession({ headers: request.headers })
      if (!session?.user) return []
      const cutoff = Date.now() - 48 * 60 * 60 * 1000
      const rows = await env.BARK_DB
        .prepare(
          `SELECT DISTINCT
             c.id, c.dog_id, c.park_id, c.arrived_at, c.departed_at,
             c.eta_label, c.vibe_note,
             d.name  AS dog_name,
             d.breed AS dog_breed,
             d.photo_url AS dog_photo_url,
             p.name  AS park_name
           FROM checkins c
           JOIN dogs d ON c.dog_id = d.id
           JOIN parks p ON c.park_id = p.id
           JOIN bark_buddies bb ON bb.broadcaster_owner_id = d.owner_user_id
           WHERE bb.audience_owner_id = ?
             AND bb.audience_muted = 0
             AND c.arrived_at > ?
           ORDER BY c.arrived_at DESC
           LIMIT 50`
        )
        .bind(session.user.id, cutoff)
        .all()
      return rows.results as unknown as BuddyCheckinData[]
    } catch {
      return []
    }
  }
)
