// Server function: fetch park detail (heatmap + reports + feed) — SSR-safe.
//
// Two exports:
//   getParkDetailFn  — plain async function; call directly from SSR loaders
//   getParkDetail    — createServerFn wrapper; call from CSR (makes HTTP POST to /_server)

import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { createAuth } from '~/lib/auth'
import type { Env } from '~/worker'

export interface HeatmapDogData {
  id: string
  name: string
  breed: string | null
  photo_url: string | null
  bio: string | null
  eta_label: string
  arrived_at: number
}

export interface HeatmapData {
  dogCount: number
  dogs: HeatmapDogData[]
}

export interface ReportData {
  id: string
  park_id: string
  reporter_dog_id: string
  reporter_dog_name: string
  condition_type: string
  note: string | null
  upvotes: number
  created_at: number
  expires_at: number | null
  cleared_at: number | null
}

export interface FeedItemData {
  type: string
  id: string
  dog_id?: string
  dog_name?: string
  dog_photo_url?: string | null
  text?: string | null
  photo_url?: string | null
  created_at?: number
  arrived_at?: number
  eta_label?: string
  vibe_note?: string | null
}

export interface ParkDetailData {
  id: string
  name: string
  address_text: string
  lat: number | null
  lng: number | null
  notes: string | null
  created_at: number
  features?: string | null
  google_maps_url?: string | null
  is_favorited?: boolean
}

export interface MyDogData {
  id: string
  name: string
}

export interface ParkDetailResult {
  park: ParkDetailData
  heatmap: HeatmapData
  activeReports: ReportData[]
  recentFeed: FeedItemData[]
  authed: boolean
  myDogs: MyDogData[]
}

export async function getParkDetailFn(parkId: string): Promise<ParkDetailResult | null> {
    const env = globalThis.__env__ as Env | undefined
    if (!env?.BARK_DB) return null
    const db = env.BARK_DB

    const park = await db.prepare('SELECT * FROM parks WHERE id = ?').bind(parkId).first()
    if (!park) return null

    const nowMs = Date.now()
    const twoHoursAgo = nowMs - 2 * 60 * 60 * 1000

    // Heatmap: latest active check-in per dog
    const activeDogs = await db
      .prepare(
        `SELECT d.id, d.name, d.breed, d.photo_url, d.bio, c.eta_label, c.arrived_at
         FROM checkins c
         JOIN dogs d ON c.dog_id = d.id
         INNER JOIN (
           SELECT dog_id, MAX(arrived_at) AS max_arrived
           FROM checkins
           WHERE park_id = ? AND departed_at IS NULL AND arrived_at >= ?
           GROUP BY dog_id
         ) latest ON c.dog_id = latest.dog_id AND c.arrived_at = latest.max_arrived
         WHERE c.park_id = ? AND c.departed_at IS NULL`
      )
      .bind(parkId, twoHoursAgo, parkId)
      .all()

    const heatmap: HeatmapData = {
      dogCount: activeDogs.results.length,
      dogs: activeDogs.results as unknown as HeatmapDogData[],
    }

    // Active reports
    const activeReports = await db
      .prepare(
        `SELECT r.*, d.name as reporter_dog_name
         FROM reports r
         JOIN dogs d ON r.reporter_dog_id = d.id
         WHERE r.park_id = ?
           AND r.cleared_at IS NULL
           AND (r.expires_at IS NULL OR r.expires_at > ?)
         ORDER BY r.upvotes DESC, r.created_at DESC`
      )
      .bind(parkId, nowMs)
      .all()

    // Auth check
    let recentFeed: unknown[] = []
    let myDogsList: MyDogData[] = []
    const auth = createAuth(env.BARK_DB, env.BETTER_AUTH_SECRET, env.MANDRILL_API_KEY)
    const request = getRequest()
    const session = await auth.api.getSession({ headers: request.headers })
    const isAuthed = !!(session?.user)

    if (session?.user) {
      const userId = session.user.id
      const myDogs = await db
        .prepare('SELECT id, name FROM dogs WHERE owner_user_id = ? AND archived = 0')
        .bind(userId)
        .all<{ id: string; name: string }>()

      myDogsList = myDogs.results.map(d => ({ id: d.id, name: d.name }))
      const myDogIds = myDogs.results.map(d => d.id)

      if (myDogIds.length > 0) {
        const placeholders = myDogIds.map(() => '?').join(',')
        const friends = await db
          .prepare(
            `SELECT DISTINCT
               CASE WHEN dog_a_id IN (${placeholders}) THEN dog_b_id ELSE dog_a_id END AS friend_dog_id
             FROM sniffs
             WHERE status = 'mutual'
               AND (dog_a_id IN (${placeholders}) OR dog_b_id IN (${placeholders}))`
          )
          .bind(...myDogIds, ...myDogIds, ...myDogIds)
          .all<{ friend_dog_id: string }>()

        const friendIds = friends.results.map(f => f.friend_dog_id)
        const allVisibleDogIds = [...myDogIds, ...friendIds]

        if (allVisibleDogIds.length > 0) {
          const fp = allVisibleDogIds.map(() => '?').join(',')

          const posts = await db
            .prepare(
              `SELECT 'post' AS type, p.id, p.dog_id, p.text, p.photo_url, p.created_at,
                      d.name as dog_name, d.photo_url as dog_photo_url
               FROM posts p
               JOIN dogs d ON p.dog_id = d.id
               WHERE p.park_id = ? AND p.dog_id IN (${fp}) AND p.deleted_at IS NULL
               ORDER BY p.created_at DESC
               LIMIT 20`
            )
            .bind(parkId, ...allVisibleDogIds)
            .all()

          const checkins = await db
            .prepare(
              `SELECT 'checkin' AS type, c.id, c.dog_id, c.arrived_at, c.eta_label, c.vibe_note,
                      d.name as dog_name, d.photo_url as dog_photo_url
               FROM checkins c
               JOIN dogs d ON c.dog_id = d.id
               WHERE c.park_id = ? AND c.dog_id IN (${fp})
               ORDER BY c.arrived_at DESC
               LIMIT 20`
            )
            .bind(parkId, ...allVisibleDogIds)
            .all()

          const merged = [
            ...posts.results.map(p => ({
              ...p,
              _ts: (p as Record<string, unknown>).created_at as number,
            })),
            ...checkins.results.map(c => ({
              ...c,
              _ts: (c as Record<string, unknown>).arrived_at as number,
            })),
          ]
          merged.sort((a, b) => b._ts - a._ts)
          recentFeed = merged.slice(0, 30)
        }
      }
    }

    // is_favorited
    let isFavorited = false
    if (session?.user) {
      const favRow = await db
        .prepare('SELECT 1 FROM user_park_favorites WHERE user_id = ? AND park_id = ?')
        .bind(session.user.id, parkId)
        .first()
      isFavorited = favRow !== null
    }

    return {
      park: { ...(park as unknown as ParkDetailData), is_favorited: isFavorited },
      heatmap,
      activeReports: activeReports.results as unknown as ReportData[],
      recentFeed: recentFeed as unknown as FeedItemData[],
      authed: isAuthed,
      myDogs: myDogsList,
    }
}

export const getParkDetail = createServerFn({ method: 'GET' })
  .validator((input: { parkId: string }) => input)
  .handler(async ({ data: { parkId } }) => getParkDetailFn(parkId))
