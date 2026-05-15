// getAllAchievementsFn — plain async function implementation for SSR loaders.
// Route loaders call this directly when import.meta.env.SSR is true.
// See get-all-achievements.server-fn.ts for the createServerFn wrapper used during CSR.

import { getRequest } from '@tanstack/react-start/server'
import { createAuth } from '~/lib/auth'
import type { Env } from '~/worker'
import type { DogAward, DogWithAwards } from './get-all-achievements.server-fn'

export async function getAllAchievementsFn(): Promise<DogWithAwards[]> {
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
