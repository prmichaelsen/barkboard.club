// achievements-compute.test.ts — FR19 achievement computation engine
// Tests the business logic in lib/achievements/compute.ts using scripted mock D1.
//
// Coverage:
//   barkstreak_3/7   — consecutive UTC-day streak thresholds
//   double_trouble   — 2+ verified check-ins in one UTC day
//   pawplorer_3      — 3 distinct parks visited (all-time)
//   night_howl       — check-in between 21:00–05:00 UTC
//   early_bird       — first verified arrival at a park on a given UTC day
//   dog_pack_3       — 3+ mutual-sniff dogs at same park in same hour window

import { describe, it, expect } from 'vitest'
import { computeAchievements } from '~/lib/achievements/compute'
import { createMockD1 } from './mock-d1'

const DOG_ID = 'dog-1'

const DAY_MS  = 86_400_000
const HOUR_MS =  3_600_000

// Day 100 at epoch-ms — a round UTC midnight so utcDayStart(BASE) === BASE.
const BASE = 100 * DAY_MS

// Daytime offset: 10:00 UTC — won't trigger night_howl (not in [21:00–05:00]).
const NOON = 10 * HOUR_MS

// Build a verified check-in row.
function ci(id: string, park_id: string, arrived_at: number) {
  return { id, park_id, arrived_at, verified_at: arrived_at + 1 }
}

// SQL matcher for the main checkins SELECT in computeAchievements.
// The query uses a multi-line template literal; 'ORDER BY arrived_at ASC' appears
// on its own line and is unique to this query within compute.ts.
const CHECKINS_SQL = 'ORDER BY arrived_at ASC'

// Spec that makes every INSERT OR IGNORE into dog_achievements succeed (changes = 1).
const INSERT_OK = { sql: 'dog_achievements', changes: 1 }

// Spec that makes the early_bird MIN query return a time that won't match the
// dog's own arrival (so early_bird is skipped when it's not under test).
const EARLY_BIRD_SKIP = { sql: 'MIN(arrived_at)', first: { min_arrived: 0 } }

// ─── Empty check-ins ─────────────────────────────────────────────────────────

describe('computeAchievements — empty', () => {
  it('returns no awards when the dog has no verified check-ins', async () => {
    const { db } = createMockD1([
      { sql: CHECKINS_SQL, all: [] },
    ])
    const result = await computeAchievements({ dogId: DOG_ID, db: db as never })
    expect(result.newAwards).toEqual([])
  })
})

// ─── barkstreak ──────────────────────────────────────────────────────────────

describe('computeAchievements — barkstreak', () => {
  it('awards barkstreak_3 for exactly 3 consecutive UTC days', async () => {
    const checkins = [
      ci('c1', 'p1', BASE - 2 * DAY_MS + NOON),  // day 98 @ 10:00
      ci('c2', 'p1', BASE - 1 * DAY_MS + NOON),  // day 99 @ 10:00
      ci('c3', 'p1', BASE + NOON),                // day 100 @ 10:00
    ]
    const { db } = createMockD1([
      { sql: CHECKINS_SQL, all: checkins },
      INSERT_OK,
      EARLY_BIRD_SKIP,
    ])
    const result = await computeAchievements({ dogId: DOG_ID, db: db as never })
    const kinds = result.newAwards.map(a => a.kind)
    expect(kinds).toContain('barkstreak_3')
    expect(kinds).not.toContain('barkstreak_7')
    expect(kinds).not.toContain('barkstreak_30')
  })

  it('does NOT award barkstreak_3 when the 3 days are non-consecutive (gap between day 97 and day 99)', async () => {
    const checkins = [
      ci('c1', 'p1', BASE - 3 * DAY_MS + NOON),  // day 97 — gap
      ci('c2', 'p1', BASE - 1 * DAY_MS + NOON),  // day 99
      ci('c3', 'p1', BASE + NOON),                // day 100
    ]
    // streak = 2 (day 100, day 99); threshold 3 not met
    const { db } = createMockD1([
      { sql: CHECKINS_SQL, all: checkins },
      INSERT_OK,
      EARLY_BIRD_SKIP,
    ])
    const result = await computeAchievements({ dogId: DOG_ID, db: db as never })
    const kinds = result.newAwards.map(a => a.kind)
    expect(kinds).not.toContain('barkstreak_3')
  })

  it('awards barkstreak_3 but NOT barkstreak_7 when streak = 6', async () => {
    // 6 consecutive days: day 95..100
    const checkins = Array.from({ length: 6 }, (_, i) =>
      ci(`c${i}`, 'p1', BASE - (5 - i) * DAY_MS + NOON),
    )
    const { db } = createMockD1([
      { sql: CHECKINS_SQL, all: checkins },
      INSERT_OK,
      EARLY_BIRD_SKIP,
    ])
    const result = await computeAchievements({ dogId: DOG_ID, db: db as never })
    const kinds = result.newAwards.map(a => a.kind)
    expect(kinds).toContain('barkstreak_3')
    expect(kinds).not.toContain('barkstreak_7')
  })
})

// ─── double_trouble ───────────────────────────────────────────────────────────

describe('computeAchievements — double_trouble', () => {
  it('awards double_trouble for 2 check-ins on the same UTC day', async () => {
    const checkins = [
      ci('c1', 'p1', BASE + 9  * HOUR_MS),   // day 100 @ 09:00
      ci('c2', 'p2', BASE + 11 * HOUR_MS),   // day 100 @ 11:00
    ]
    const { db } = createMockD1([
      { sql: CHECKINS_SQL, all: checkins },
      INSERT_OK,
      EARLY_BIRD_SKIP,
    ])
    const result = await computeAchievements({ dogId: DOG_ID, db: db as never })
    const kinds = result.newAwards.map(a => a.kind)
    expect(kinds).toContain('double_trouble')
  })

  it('does NOT award double_trouble for a single check-in on a day', async () => {
    const checkins = [ci('c1', 'p1', BASE + NOON)]
    const { db } = createMockD1([
      { sql: CHECKINS_SQL, all: checkins },
      INSERT_OK,
      EARLY_BIRD_SKIP,
    ])
    const result = await computeAchievements({ dogId: DOG_ID, db: db as never })
    const kinds = result.newAwards.map(a => a.kind)
    expect(kinds).not.toContain('double_trouble')
  })
})

// ─── pawplorer ────────────────────────────────────────────────────────────────

describe('computeAchievements — pawplorer', () => {
  it('awards pawplorer_3 on visiting 3 distinct parks', async () => {
    const checkins = [
      ci('c1', 'park-a', BASE - 2 * DAY_MS + NOON),
      ci('c2', 'park-b', BASE - 1 * DAY_MS + NOON),
      ci('c3', 'park-c', BASE + NOON),
    ]
    const { db } = createMockD1([
      { sql: CHECKINS_SQL, all: checkins },
      INSERT_OK,
      EARLY_BIRD_SKIP,
    ])
    const result = await computeAchievements({ dogId: DOG_ID, db: db as never })
    const kinds = result.newAwards.map(a => a.kind)
    expect(kinds).toContain('pawplorer_3')
  })

  it('does NOT award pawplorer_3 for only 2 distinct parks', async () => {
    const checkins = [
      ci('c1', 'park-a', BASE - 1 * DAY_MS + NOON),
      ci('c2', 'park-b', BASE + NOON),
    ]
    const { db } = createMockD1([
      { sql: CHECKINS_SQL, all: checkins },
      INSERT_OK,
      EARLY_BIRD_SKIP,
    ])
    const result = await computeAchievements({ dogId: DOG_ID, db: db as never })
    const kinds = result.newAwards.map(a => a.kind)
    expect(kinds).not.toContain('pawplorer_3')
  })
})

// ─── night_howl ───────────────────────────────────────────────────────────────

describe('computeAchievements — night_howl', () => {
  it('awards night_howl for check-in at 22:00 UTC (late night)', async () => {
    const nightTs = BASE + 22 * HOUR_MS
    const { db } = createMockD1([
      { sql: CHECKINS_SQL, all: [ci('c1', 'p1', nightTs)] },
      INSERT_OK,
      EARLY_BIRD_SKIP,
    ])
    const result = await computeAchievements({ dogId: DOG_ID, db: db as never })
    expect(result.newAwards.map(a => a.kind)).toContain('night_howl')
  })

  it('awards night_howl for check-in at 03:00 UTC (early morning)', async () => {
    const earlyTs = BASE + 3 * HOUR_MS
    const { db } = createMockD1([
      { sql: CHECKINS_SQL, all: [ci('c1', 'p1', earlyTs)] },
      INSERT_OK,
      EARLY_BIRD_SKIP,
    ])
    const result = await computeAchievements({ dogId: DOG_ID, db: db as never })
    expect(result.newAwards.map(a => a.kind)).toContain('night_howl')
  })

  it('does NOT award night_howl for check-in at 10:00 UTC (daytime)', async () => {
    const { db } = createMockD1([
      { sql: CHECKINS_SQL, all: [ci('c1', 'p1', BASE + NOON)] },
      INSERT_OK,
      EARLY_BIRD_SKIP,
    ])
    const result = await computeAchievements({ dogId: DOG_ID, db: db as never })
    expect(result.newAwards.map(a => a.kind)).not.toContain('night_howl')
  })
})

// ─── early_bird ───────────────────────────────────────────────────────────────

describe('computeAchievements — early_bird', () => {
  it('awards early_bird when dog is the first verified arrival at a park on a given day', async () => {
    const dogTs = BASE + 7 * HOUR_MS  // 07:00 UTC
    const { db } = createMockD1([
      { sql: CHECKINS_SQL, all: [ci('c1', 'park-x', dogTs)] },
      INSERT_OK,
      // MIN query returns the dog's own time → dog IS the earliest
      { sql: 'MIN(arrived_at)', first: { min_arrived: dogTs } },
    ])
    const result = await computeAchievements({ dogId: DOG_ID, db: db as never })
    expect(result.newAwards.map(a => a.kind)).toContain('early_bird')
  })

  it('does NOT award early_bird when another dog arrived earlier', async () => {
    const dogTs     = BASE + 8 * HOUR_MS  // 08:00 UTC
    const earlierTs = BASE + 7 * HOUR_MS  // another dog at 07:00
    const { db } = createMockD1([
      { sql: CHECKINS_SQL, all: [ci('c1', 'park-x', dogTs)] },
      INSERT_OK,
      // MIN query returns an earlier time → dog is NOT the earliest
      { sql: 'MIN(arrived_at)', first: { min_arrived: earlierTs } },
    ])
    const result = await computeAchievements({ dogId: DOG_ID, db: db as never })
    expect(result.newAwards.map(a => a.kind)).not.toContain('early_bird')
  })
})

// ─── dog_pack_3 ───────────────────────────────────────────────────────────────

describe('computeAchievements — dog_pack_3', () => {
  it('awards dog_pack_3 when 3 mutually-sniffed dogs check in during the same hour window', async () => {
    const windowStart = BASE + NOON  // 10:00 UTC
    const dogTs = windowStart + 5_000

    // Window-dogs rows returned by the pack-detection query
    const windowDogs = [
      { dog_id: DOG_ID,  park_id: 'park-y', window_start: windowStart, arrived_at: dogTs },
      { dog_id: 'dog-2', park_id: 'park-y', window_start: windowStart, arrived_at: windowStart + 10_000 },
      { dog_id: 'dog-3', park_id: 'park-y', window_start: windowStart, arrived_at: windowStart + 15_000 },
    ]

    // Canonical (a < b) mutual sniff edges for all three pairs
    const sniffEdges = [
      { dog_a_id: 'dog-1', dog_b_id: 'dog-2' },
      { dog_a_id: 'dog-1', dog_b_id: 'dog-3' },
      { dog_a_id: 'dog-2', dog_b_id: 'dog-3' },
    ]

    const { db } = createMockD1([
      { sql: CHECKINS_SQL, all: [ci('c1', 'park-y', dogTs)] },
      INSERT_OK,
      EARLY_BIRD_SKIP,
      { sql: 'DISTINCT dog_id', all: windowDogs },
      { sql: 'FROM sniffs', all: sniffEdges },
    ])
    const result = await computeAchievements({ dogId: DOG_ID, db: db as never })
    expect(result.newAwards.map(a => a.kind)).toContain('dog_pack_3')
  })

  it('does NOT award dog_pack_3 when fewer than 3 dogs are in the window', async () => {
    const windowStart = BASE + NOON
    const dogTs = windowStart + 5_000

    const onlyTwoDogs = [
      { dog_id: DOG_ID,  park_id: 'park-y', window_start: windowStart, arrived_at: dogTs },
      { dog_id: 'dog-2', park_id: 'park-y', window_start: windowStart, arrived_at: windowStart + 10_000 },
    ]

    const { db } = createMockD1([
      { sql: CHECKINS_SQL, all: [ci('c1', 'park-y', dogTs)] },
      INSERT_OK,
      EARLY_BIRD_SKIP,
      { sql: 'DISTINCT dog_id', all: onlyTwoDogs },
    ])
    const result = await computeAchievements({ dogId: DOG_ID, db: db as never })
    expect(result.newAwards.map(a => a.kind)).not.toContain('dog_pack_3')
  })

  it('does NOT award dog_pack_3 when not all dog pairs are mutual sniffs', async () => {
    const windowStart = BASE + NOON
    const dogTs = windowStart + 5_000

    const windowDogs = [
      { dog_id: DOG_ID,  park_id: 'park-y', window_start: windowStart, arrived_at: dogTs },
      { dog_id: 'dog-2', park_id: 'park-y', window_start: windowStart, arrived_at: windowStart + 10_000 },
      { dog_id: 'dog-3', park_id: 'park-y', window_start: windowStart, arrived_at: windowStart + 15_000 },
    ]

    // Missing the dog-2 <-> dog-3 mutual sniff edge
    const incompleteSniffs = [
      { dog_a_id: 'dog-1', dog_b_id: 'dog-2' },
      { dog_a_id: 'dog-1', dog_b_id: 'dog-3' },
      // dog-2 <-> dog-3 intentionally absent
    ]

    const { db } = createMockD1([
      { sql: CHECKINS_SQL, all: [ci('c1', 'park-y', dogTs)] },
      INSERT_OK,
      EARLY_BIRD_SKIP,
      { sql: 'DISTINCT dog_id', all: windowDogs },
      { sql: 'FROM sniffs', all: incompleteSniffs },
    ])
    const result = await computeAchievements({ dogId: DOG_ID, db: db as never })
    expect(result.newAwards.map(a => a.kind)).not.toContain('dog_pack_3')
  })
})
