// getPublicDogFn — plain async function implementation for SSR loaders.
// Route loaders call this directly when import.meta.env.SSR is true.
// See get-public-dog.server-fn.ts for the createServerFn wrapper used during CSR.

import type { Env } from '~/worker'
import type { PublicDogData } from './get-public-dog.server-fn'

export async function getPublicDogFn(dogId: string): Promise<PublicDogData | null> {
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
}
