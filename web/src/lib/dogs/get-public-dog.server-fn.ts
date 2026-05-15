// Server function: fetch a single public dog profile by ID — SSR-safe.
//
// For SSR loaders, use a dynamic import of get-public-dog.server-impl.server.ts instead:
//   const { getPublicDogFn } = await import('~/lib/dogs/get-public-dog.server-impl.server')

import { createServerFn } from '@tanstack/react-start'
import type { Env } from '~/worker'

export interface PublicDogData {
  id: string
  name: string
  breed: string | null
  age_years: number | null
  bio: string | null
  favorite_toy: string | null
  favorite_activity: string | null
  photo_url: string | null
  created_at: number
  allow_rebarks: 0 | 1
}

export const getPublicDog = createServerFn({ method: 'GET' })
  .validator((input: { dogId: string }) => input)
  .handler(async ({ data: { dogId } }): Promise<PublicDogData | null> => {
    const env = globalThis.__env__ as Env | undefined
    if (!env?.BARK_DB) return null
    const row = await env.BARK_DB
      .prepare(
        `SELECT id, name, breed, age_years, bio, favorite_toy, favorite_activity, photo_url, created_at, allow_rebarks
         FROM dogs WHERE id = ? AND archived = 0`
      )
      .bind(dogId)
      .first()
    return row as unknown as PublicDogData | null
  })
