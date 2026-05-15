// getSniffDataFn — plain async function implementation for SSR loaders.
// Route loaders call this directly when import.meta.env.SSR is true.
// See get-sniff-data.server-fn.ts for the createServerFn wrapper used during CSR.

import { getRequest } from '@tanstack/react-start/server'
import { createAuth } from '~/lib/auth'
import type { Env } from '~/worker'
import type { SniffPageData, PublicDog, UserDog } from './get-sniff-data.server-fn'

export async function getSniffDataFn(token: string): Promise<SniffPageData> {
  const env = globalThis.__env__ as Env | undefined
  if (!env?.BARK_DB) return { dog: null, notFound: true, authed: false, sniffStatus: null }
  const db = env.BARK_DB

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

  const auth = createAuth(env.BARK_DB, env.BETTER_AUTH_SECRET, env.MANDRILL_API_KEY)
  const request = getRequest()
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) {
    return { dog: publicDog, notFound: false, authed: false, sniffStatus: null }
  }

  const userId = session.user.id

  const userDogs = await db
    .prepare('SELECT id, name FROM dogs WHERE owner_user_id = ? AND archived = 0')
    .bind(userId)
    .all<{ id: string; name: string }>()

  const dogIds = userDogs.results.map(d => d.id)
  if (dogIds.length === 0) {
    return { dog: publicDog, notFound: false, authed: true, sniffStatus: { dogs: [], targetDogId } }
  }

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
