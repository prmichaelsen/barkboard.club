// Server function: combined sniff page data (invite dog + auth + sniff status) — SSR-safe.
// Combines getInvite + getSniffStatus into a single loader call to avoid waterfalls.
//
// Two exports:
//   getSniffDataFn  — plain async function; call directly from SSR loaders
//   getSniffData    — createServerFn wrapper; call from CSR (makes HTTP POST to /_server)

import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { createAuth } from '~/lib/auth'
import type { Env } from '~/worker'

export interface PublicDog {
  id: string
  name: string
  breed: string | null
  age_years: number | null
  bio: string | null
  favorite_toy: string | null
  favorite_activity: string | null
  photo_url: string | null
  created_at: number
}

export interface UserDog {
  id: string
  name: string
  alreadySniffed: boolean
}

export interface SniffStatus {
  dogs: UserDog[]
  targetDogId: string
}

export interface SniffPageData {
  dog: PublicDog | null
  notFound: boolean
  authed: boolean
  sniffStatus: SniffStatus | null
}

export async function getSniffDataFn(token: string): Promise<SniffPageData> {
    const env = globalThis.__env__ as Env | undefined
    if (!env?.BARK_DB) return { dog: null, notFound: true, authed: false, sniffStatus: null }
    const db = env.BARK_DB

    // Resolve invite token → dog
    const invite = await db
      .prepare('SELECT owner_dog_id FROM invites WHERE token = ?')
      .bind(token)
      .first<{ owner_dog_id: string }>()
    if (!invite) return { dog: null, notFound: true, authed: false, sniffStatus: null }

    const dog = await db
      .prepare(
        `SELECT id, name, breed, age_years, bio, favorite_toy, favorite_activity, photo_url, created_at
         FROM dogs WHERE id = ? AND archived = 0`
      )
      .bind(invite.owner_dog_id)
      .first()
    if (!dog) return { dog: null, notFound: true, authed: false, sniffStatus: null }

    const publicDog = dog as unknown as PublicDog
    const targetDogId = invite.owner_dog_id

    // Check auth session
    const auth = createAuth(env.BARK_DB, env.BETTER_AUTH_SECRET, env.MANDRILL_API_KEY)
    const request = getRequest()
    const session = await auth.api.getSession({ headers: request.headers })
    if (!session?.user) {
      return { dog: publicDog, notFound: false, authed: false, sniffStatus: null }
    }

    const userId = session.user.id

    // Get user's dogs + sniff edges
    const userDogs = await db
      .prepare('SELECT id, name FROM dogs WHERE owner_user_id = ? AND archived = 0')
      .bind(userId)
      .all<{ id: string; name: string }>()

    const dogIds = userDogs.results.map(d => d.id)
    if (dogIds.length === 0) {
      return { dog: publicDog, notFound: false, authed: true, sniffStatus: { dogs: [], targetDogId } }
    }

    // Check existing sniff edges
    const placeholders = dogIds.map(() => '?').join(',')
    const edgesA = await db
      .prepare(
        `SELECT dog_a_id, dog_b_id FROM sniffs WHERE dog_a_id IN (${placeholders}) AND dog_b_id = ?`
      )
      .bind(...dogIds, targetDogId)
      .all<{ dog_a_id: string; dog_b_id: string }>()
    const edgesB = await db
      .prepare(
        `SELECT dog_a_id, dog_b_id FROM sniffs WHERE dog_b_id IN (${placeholders}) AND dog_a_id = ?`
      )
      .bind(...dogIds, targetDogId)
      .all<{ dog_a_id: string; dog_b_id: string }>()

    const sniffedDogIds = new Set<string>()
    for (const e of [...edgesA.results, ...edgesB.results]) {
      if (e.dog_a_id === targetDogId) sniffedDogIds.add(e.dog_b_id)
      else sniffedDogIds.add(e.dog_a_id)
    }

    const dogs: UserDog[] = userDogs.results.map(d => ({
      ...d,
      alreadySniffed: sniffedDogIds.has(d.id),
    }))

    return { dog: publicDog, notFound: false, authed: true, sniffStatus: { dogs, targetDogId } }
}

export const getSniffData = createServerFn({ method: 'GET' })
  .validator((input: { token: string }) => input)
  .handler(async ({ data: { token } }) => getSniffDataFn(token))
