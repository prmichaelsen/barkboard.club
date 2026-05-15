// Server function: fetch all dogs with their achievements — SSR-safe.
// Resolves the dependent fetch pattern: dogs list → achievements per dog.
//
// For SSR loaders, use a dynamic import of get-all-achievements.server-impl.server.ts instead:
//   const { getAllAchievementsFn } = await import('~/lib/dogs/get-all-achievements.server-impl.server')

import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { createAuth } from '~/lib/auth'
import type { Env } from '~/worker'

export interface DogAward {
  id: string
  dog_id: string
  kind: string
  awarded_at: number
  metadata: string | null
}

export interface DogWithAwards {
  id: string
  name: string
  breed: string | null
  photo_url: string | null
  awards: DogAward[]
}

export const getAllAchievements = createServerFn({ method: 'GET' }).handler(
  async (): Promise<DogWithAwards[]> => {
    const env = globalThis.__env__ as Env | undefined
    if (!env?.BARK_DB) return []
    const auth = createAuth(env.BARK_DB, env.BETTER_AUTH_SECRET, env.MANDRILL_API_KEY)
    const request = getRequest()
    const session = await auth.api.getSession({ headers: request.headers })
    if (!session?.user) return []
    const dogsResult = await env.BARK_DB
      .prepare(
        'SELECT id, name, breed, photo_url FROM dogs WHERE owner_user_id = ? AND archived = 0 ORDER BY created_at ASC'
      )
      .bind(session.user.id)
      .all<{ id: string; name: string; breed: string | null; photo_url: string | null }>()
    if (dogsResult.results.length === 0) return []

    // Fetch achievements for all dogs in parallel
    const dogsWithAwards = await Promise.all(
      dogsResult.results.map(async (dog) => {
        const awardsResult = await env.BARK_DB
          .prepare(
            'SELECT id, dog_id, kind, awarded_at, metadata FROM achievements WHERE dog_id = ? ORDER BY awarded_at DESC LIMIT 100'
          )
          .bind(dog.id)
          .all<DogAward>()
        return { ...dog, awards: awardsResult.results }
      })
    )
    return dogsWithAwards
  }
)
