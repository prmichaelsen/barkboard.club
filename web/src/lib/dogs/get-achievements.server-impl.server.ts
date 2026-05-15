// getAchievementsFn — plain async function implementation for SSR loaders.
// Route loaders call this directly when import.meta.env.SSR is true.
// See get-achievements.server-fn.ts for the createServerFn wrapper used during CSR.

import type { Env } from '~/worker'
import type { AchievementEntry } from './get-achievements.server-fn'

export async function getAchievementsFn(dogId: string, limit?: number): Promise<AchievementEntry[]> {
  const env = globalThis.__env__ as Env | undefined
  if (!env?.BARK_DB) return []
  const dog = await env.BARK_DB
    .prepare('SELECT id FROM dogs WHERE id = ? AND archived = 0')
    .bind(dogId)
    .first()
  if (!dog) return []
  const effectiveLimit = limit ?? 100
  const result = await env.BARK_DB
    .prepare(
      'SELECT id, dog_id, kind, awarded_at, metadata FROM achievements WHERE dog_id = ? ORDER BY awarded_at DESC LIMIT ?'
    )
    .bind(dogId, effectiveLimit)
    .all()
  return result.results as unknown as AchievementEntry[]
}
