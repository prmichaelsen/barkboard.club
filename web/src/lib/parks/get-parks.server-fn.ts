// Server function: fetch all parks with active dog count — SSR-safe.
//
// For SSR loaders, use a dynamic import of get-parks.server-impl.server.ts instead:
//   const { getParksFn } = await import('~/lib/parks/get-parks.server-impl.server')

import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { createAuth } from '~/lib/auth'
import type { Env } from '~/worker'

export interface ParkData {
  id: string
  name: string
  address_text: string | null
  lat: number | null
  lng: number | null
  notes: string | null
  created_at: number
  active_dog_count: number
  active_report_count: number
  is_favorited: boolean
}

export const getParks = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ParkData[]> => {
    const env = globalThis.__env__ as Env | undefined
    if (!env?.BARK_DB) return []
    try {
      const nowMs = Date.now()
      const cutoff = nowMs - 2 * 60 * 60 * 1000
      const db = env.BARK_DB

      const result = await db
        .prepare(
          `SELECT p.id, p.name, p.address_text, p.lat, p.lng, p.notes, p.created_at,
            (SELECT COUNT(DISTINCT c.dog_id) FROM checkins c
             WHERE c.park_id = p.id AND c.departed_at IS NULL
             AND c.arrived_at > ?) as active_dog_count,
            (SELECT COUNT(*) FROM reports r
             WHERE r.park_id = p.id
               AND r.cleared_at IS NULL
               AND (r.expires_at IS NULL OR r.expires_at > ?)) as active_report_count
           FROM parks p ORDER BY p.name ASC`
        )
        .bind(cutoff, nowMs)
        .all<{ id: string; name: string; address_text: string | null; lat: number | null; lng: number | null; notes: string | null; created_at: number; active_dog_count: number; active_report_count: number }>()

      // Check if user is authenticated (for is_favorited)
      const auth = createAuth(env.BARK_DB, env.BETTER_AUTH_SECRET, env.MANDRILL_API_KEY)
      const request = getRequest()
      const session = await auth.api.getSession({ headers: request.headers })
      const authedUserId = session?.user?.id ?? null

      if (!authedUserId) {
        return result.results.map(p => ({ ...p, is_favorited: false }))
      }

      const favs = await db
        .prepare('SELECT park_id FROM user_park_favorites WHERE user_id = ?')
        .bind(authedUserId)
        .all<{ park_id: string }>()
      const favSet = new Set(favs.results.map(f => f.park_id))

      return result.results.map(p => ({ ...p, is_favorited: favSet.has(p.id) }))
    } catch {
      return []
    }
  }
)
