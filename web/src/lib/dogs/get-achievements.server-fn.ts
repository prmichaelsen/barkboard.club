// Server function: fetch achievements for a dog — SSR-safe, public endpoint.
//
// For SSR loaders, use a dynamic import of get-achievements.server-impl.server.ts instead:
//   const { getAchievementsFn } = await import('~/lib/dogs/get-achievements.server-impl.server')

import { createServerFn } from '@tanstack/react-start'
import type { Env } from '~/worker'

export interface AchievementEntry {
  id: string
  dog_id: string
  kind: string
  awarded_at: number
  metadata: string | null
}

export const getAchievements = createServerFn({ method: 'GET' })
  .validator((input: { dogId: string; limit?: number }) => input)
  .handler(async ({ data: { dogId, limit } }): Promise<AchievementEntry[]> => {
    const env = globalThis.__env__ as Env | undefined
    if (!env?.BARK_DB) return []
    // Verify dog exists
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
  })
