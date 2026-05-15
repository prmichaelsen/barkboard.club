// Server function: fetch public owner profile — SSR-safe.
//
// Two exports:
//   getOwnerProfileFn  — plain async function; call directly from SSR loaders
//   getOwnerProfile    — createServerFn wrapper; call from CSR (makes HTTP POST to /_server)

import { createServerFn } from '@tanstack/react-start'
import type { Env } from '~/worker'

export interface OwnerProfile {
  owner: {
    id: string
    display_name: string
    dog_count: number
    buddy_count: number
  }
  dogs: Array<{
    id: string
    name: string
    breed: string | null
    photo_key: string | null
  }>
  recent_parks: Array<{
    park_id: string
    park_name: string
    last_visit: number
  }>
  recent_posts: Array<{
    id: string
    dog_name: string
    content: string
    created_at: number
    park_name: string | null
  }>
}

const THIRTY_DAYS_S = 30 * 24 * 60 * 60

export async function getOwnerProfileFn(ownerId: string): Promise<OwnerProfile | null> {
    const env = globalThis.__env__ as Env | undefined
    if (!env?.BARK_DB) return null
    const db = env.BARK_DB

    // Check if user exists
    const user = await db
      .prepare('SELECT id, name FROM user WHERE id = ?')
      .bind(ownerId)
      .first<{ id: string; name: string }>()
    if (!user) return null

    // Fetch dogs
    const dogsResult = await db
      .prepare('SELECT id, name, breed, photo_url as photo_key FROM dogs WHERE owner_user_id = ? AND archived = 0 ORDER BY created_at ASC')
      .bind(ownerId)
      .all()
    const dogs = dogsResult.results as unknown as OwnerProfile['dogs']

    // Fetch buddy count
    const dogIds = dogs.map(d => d.id)
    let buddyCount = 0
    if (dogIds.length > 0) {
      const placeholders = dogIds.map(() => '?').join(',')
      const buddyResult = await db
        .prepare(`SELECT COUNT(DISTINCT other_dog_id) as cnt FROM bark_buddies WHERE dog_id IN (${placeholders})`)
        .bind(...dogIds)
        .first<{ cnt: number }>()
      buddyCount = buddyResult?.cnt ?? 0
    }

    // Recent parks (last 30 days)
    const cutoff = Math.floor(Date.now() / 1000) - THIRTY_DAYS_S
    let recentParks: OwnerProfile['recent_parks'] = []
    if (dogIds.length > 0) {
      const placeholders = dogIds.map(() => '?').join(',')
      const parksResult = await db
        .prepare(`
          SELECT c.park_id, p.name as park_name, MAX(c.checked_in_at) as last_visit
          FROM checkins c
          JOIN parks p ON p.id = c.park_id
          WHERE c.dog_id IN (${placeholders}) AND c.checked_in_at > ?
          GROUP BY c.park_id
          ORDER BY last_visit DESC
          LIMIT 5
        `)
        .bind(...dogIds, cutoff)
        .all()
      recentParks = parksResult.results as unknown as OwnerProfile['recent_parks']
    }

    // Recent posts
    let recentPosts: OwnerProfile['recent_posts'] = []
    if (dogIds.length > 0) {
      const placeholders = dogIds.map(() => '?').join(',')
      const postsResult = await db
        .prepare(`
          SELECT bp.id, d.name as dog_name, bp.content, bp.created_at, p.name as park_name
          FROM bark_posts bp
          JOIN dogs d ON d.id = bp.dog_id
          LEFT JOIN parks p ON p.id = bp.park_id
          WHERE bp.dog_id IN (${placeholders})
          ORDER BY bp.created_at DESC
          LIMIT 10
        `)
        .bind(...dogIds)
        .all()
      recentPosts = postsResult.results as unknown as OwnerProfile['recent_posts']
    }

    return {
      owner: {
        id: user.id,
        display_name: user.name || 'Anonymous',
        dog_count: dogs.length,
        buddy_count: buddyCount,
      },
      dogs,
      recent_parks: recentParks,
      recent_posts: recentPosts,
    }
}

export const getOwnerProfile = createServerFn({ method: 'GET' })
  .validator((input: { ownerId: string }) => input)
  .handler(async ({ data: { ownerId } }) => getOwnerProfileFn(ownerId))
