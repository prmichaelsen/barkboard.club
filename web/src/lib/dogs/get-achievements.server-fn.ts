// Server function: fetch achievements for a dog — SSR-safe, public endpoint.
//
// Two exports:
//   getAchievementsFn  — plain async function; call directly from SSR loaders
//   getAchievements    — createServerFn wrapper; call from CSR (makes HTTP POST to /_server)

import { createServerFn } from '@tanstack/react-start'
import type { Env } from '~/worker'

export interface AchievementEntry {
  id: string
  dog_id: string
  kind: string
  awarded_at: number
  metadata: string | null
}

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

export const getAchievements = createServerFn({ method: 'GET' })
  .validator((input: { dogId: string; limit?: number }) => input)
  .handler(async ({ data: { dogId, limit } }) => getAchievementsFn(dogId, limit))
