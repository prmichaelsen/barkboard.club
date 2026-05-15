// Server function: fetch initial data for /check-in route — SSR-safe.
// Returns user's dogs, parks with active counts, and bark-buddy status.
//
// Two exports:
//   getCheckinDataFn  — plain async function; call directly from SSR loaders
//   getCheckinData    — createServerFn wrapper; call from CSR (makes HTTP POST to /_server)

import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { createAuth } from '~/lib/auth'
import type { Env } from '~/worker'

export interface CheckinDog {
  id: string
  name: string
  breed: string | null
  photo_url: string | null
}

export interface CheckinPark {
  id: string
  name: string
  address_text: string | null
  active_dog_count: number
}

export interface CheckinData {
  dogs: CheckinDog[]
  parks: CheckinPark[]
  hasBuddies: boolean
}

export async function getCheckinDataFn(): Promise<CheckinData> {
  const env = globalThis.__env__ as Env | undefined
  if (!env?.BARK_DB) return { dogs: [], parks: [], hasBuddies: false }
  try {
    const auth = createAuth(env.BARK_DB, env.BETTER_AUTH_SECRET, env.MANDRILL_API_KEY)
    const request = getRequest()
    const session = await auth.api.getSession({ headers: request.headers })
    if (!session?.user) return { dogs: [], parks: [], hasBuddies: false }

    const userId = session.user.id
    const db = env.BARK_DB

    const nowMs = Date.now()
    const cutoff = nowMs - 2 * 60 * 60 * 1000

    const [dogsResult, parksResult] = await Promise.all([
      db
        .prepare(
          'SELECT id, name, breed, photo_url FROM dogs WHERE owner_user_id = ? AND archived = 0 ORDER BY created_at ASC'
        )
        .bind(userId)
        .all<CheckinDog>(),
      db
        .prepare(
          `SELECT p.id, p.name, p.address_text,
            (SELECT COUNT(DISTINCT c.dog_id) FROM checkins c
             WHERE c.park_id = p.id AND c.departed_at IS NULL
             AND c.arrived_at > ?) as active_dog_count
           FROM parks p ORDER BY p.name ASC`
        )
        .bind(cutoff)
        .all<CheckinPark>(),
    ])

    const dogs = dogsResult.results
    const parks = parksResult.results

    let hasBuddies = false
    if (dogs.length > 0) {
      const dogIds = dogs.map(d => d.id)
      const placeholders = dogIds.map(() => '?').join(',')
      const row = await db
        .prepare(
          `SELECT 1 FROM bark_buddies
           WHERE broadcaster_dog_id IN (${placeholders})
              OR audience_dog_id IN (${placeholders})
           LIMIT 1`
        )
        .bind(...dogIds, ...dogIds)
        .first()
      hasBuddies = row !== null
    }

    return { dogs, parks, hasBuddies }
  } catch {
    return { dogs: [], parks: [], hasBuddies: false }
  }
}

export const getCheckinData = createServerFn({ method: 'GET' }).handler(getCheckinDataFn)
