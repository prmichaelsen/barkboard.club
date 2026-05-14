// Achievement computation engine — FR19 (dog achievements)
// Idempotent: safe to call multiple times; INSERT OR IGNORE via UNIQUE(dog_id, kind, awarded_at).
//
// Achievements implemented:
//   barkstreak_3 / barkstreak_7 / barkstreak_30  — consecutive UTC-day streaks
//   double_trouble                                 — 2+ verified check-ins in one UTC day
//   pawplorer_3 / pawplorer_5 / pawplorer_10       — distinct parks visited (all-time)
//   early_bird                                     — first arrival at a park on a given UTC day
//   night_howl                                     — verified check-in between 21:00–05:00 UTC
//   dog_pack_3                                     — 3+ mutual-sniff dogs at same park in same hour window

export interface DogAchievement {
  id: string
  dog_id: string
  kind: string
  awarded_at: number
  metadata: string | null
}

// ─── UTC day helpers ──────────────────────────────────────────────────────────

const DAY_MS = 86_400_000
const HOUR_MS = 3_600_000

function utcDayStart(ts: number): number {
  return Math.floor(ts / DAY_MS) * DAY_MS
}

function hourWindowStart(ts: number): number {
  return Math.floor(ts / HOUR_MS) * HOUR_MS
}

// ─── Row shapes returned by D1 ────────────────────────────────────────────────

interface CheckinRow {
  id: string
  park_id: string
  arrived_at: number
  verified_at: number
}

interface SniffRow {
  dog_a_id: string
  dog_b_id: string
}

interface HourWindowDog {
  dog_id: string
  park_id: string
  window_start: number
  arrived_at: number
}

// ─── Insert helper ────────────────────────────────────────────────────────────

async function insertAchievement(
  db: D1Database,
  dogId: string,
  kind: string,
  awardedAt: number,
  metadata: string | null,
): Promise<DogAchievement | null> {
  const id = crypto.randomUUID()
  const result = await db
    .prepare(
      `INSERT OR IGNORE INTO dog_achievements (id, dog_id, kind, awarded_at, metadata)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .bind(id, dogId, kind, awardedAt, metadata)
    .run()

  // meta: changes === 1 means the row was actually inserted (not ignored)
  if (result.meta.changes === 1) {
    return { id, dog_id: dogId, kind, awarded_at: awardedAt, metadata }
  }
  return null
}

// ─── Main export ──────────────────────────────────────────────────────────────

export async function computeAchievements(input: {
  dogId: string
  triggerCheckinId?: string
  db: D1Database
}): Promise<{ newAwards: DogAchievement[] }> {
  const { dogId, db } = input
  const newAwards: DogAchievement[] = []

  // Fetch all verified check-ins for this dog, ascending by arrived_at.
  const { results: checkins } = await db
    .prepare(
      `SELECT id, park_id, arrived_at, verified_at
       FROM checkins
       WHERE dog_id = ? AND verified_at IS NOT NULL
       ORDER BY arrived_at ASC`,
    )
    .bind(dogId)
    .all<CheckinRow>()

  if (checkins.length === 0) {
    return { newAwards }
  }

  // ── 1. barkstreak_3 / barkstreak_7 / barkstreak_30 ───────────────────────

  // Collect distinct UTC days (deduped).
  const daySet = new Set<number>()
  for (const c of checkins) {
    daySet.add(utcDayStart(c.arrived_at))
  }
  // Sort descending (most recent first).
  const days = Array.from(daySet).sort((a, b) => b - a)

  // Compute the run of consecutive days starting from the most recent.
  let streakLength = 1
  for (let i = 1; i < days.length; i++) {
    if (days[i - 1] - days[i] === DAY_MS) {
      streakLength++
    } else {
      break
    }
  }

  // For streak threshold N: awarded_at = earliest arrived_at on the Nth day back.
  // days[0] is most recent; days[N-1] is the Nth day back (0-indexed).
  const streakThresholds = [3, 7, 30] as const
  for (const threshold of streakThresholds) {
    if (streakLength >= threshold) {
      const targetDay = days[threshold - 1]
      // Earliest check-in on that day.
      const earliest = checkins.find(c => utcDayStart(c.arrived_at) === targetDay)
      if (earliest) {
        const award = await insertAchievement(
          db,
          dogId,
          `barkstreak_${threshold}`,
          earliest.arrived_at,
          null,
        )
        if (award) newAwards.push(award)
      }
    }
  }

  // ── 2. double_trouble ─────────────────────────────────────────────────────

  // Group verified check-ins by UTC day; award on the 2nd of each day.
  const byDay = new Map<number, CheckinRow[]>()
  for (const c of checkins) {
    const day = utcDayStart(c.arrived_at)
    const group = byDay.get(day) ?? []
    group.push(c)
    byDay.set(day, group)
  }

  for (const group of byDay.values()) {
    if (group.length >= 2) {
      // Already sorted ASC; 2nd check-in is index 1.
      const second = group[1]
      const award = await insertAchievement(
        db,
        dogId,
        'double_trouble',
        second.arrived_at,
        null,
      )
      if (award) newAwards.push(award)
    }
  }

  // ── 3. pawplorer_3 / pawplorer_5 / pawplorer_10 ───────────────────────────

  // Ordered list of first-visit timestamps per distinct park.
  const firstVisitByPark = new Map<string, number>()
  for (const c of checkins) {
    if (!firstVisitByPark.has(c.park_id)) {
      firstVisitByPark.set(c.park_id, c.arrived_at)
    }
  }

  // Sort by first visit ascending.
  const parkFirstVisits = Array.from(firstVisitByPark.values()).sort((a, b) => a - b)
  const pawplorerThresholds = [3, 5, 10] as const
  for (const threshold of pawplorerThresholds) {
    if (parkFirstVisits.length >= threshold) {
      // awarded_at = first visit to the Nth distinct park.
      const awardedAt = parkFirstVisits[threshold - 1]
      const award = await insertAchievement(
        db,
        dogId,
        `pawplorer_${threshold}`,
        awardedAt,
        null,
      )
      if (award) newAwards.push(award)
    }
  }

  // ── 4. early_bird ─────────────────────────────────────────────────────────

  // For each (park_id, UTC-day) pair, check if this dog was the very first arrival.
  // Group this dog's verified check-ins by (park_id, day).
  const dogEarliestByParkDay = new Map<string, number>()
  for (const c of checkins) {
    const key = `${c.park_id}::${utcDayStart(c.arrived_at)}`
    const existing = dogEarliestByParkDay.get(key)
    if (existing === undefined || c.arrived_at < existing) {
      dogEarliestByParkDay.set(key, c.arrived_at)
    }
  }

  for (const [key, dogEarliest] of dogEarliestByParkDay.entries()) {
    const [parkId, dayStr] = key.split('::')
    const dayStart = Number(dayStr)
    const dayEnd = dayStart + DAY_MS

    // Find the earliest verified check-in at this park on this day by ANY dog.
    const earliest = await db
      .prepare(
        `SELECT MIN(arrived_at) as min_arrived
         FROM checkins
         WHERE park_id = ? AND verified_at IS NOT NULL
           AND arrived_at >= ? AND arrived_at < ?`,
      )
      .bind(parkId, dayStart, dayEnd)
      .first<{ min_arrived: number | null }>()

    if (earliest?.min_arrived === dogEarliest) {
      const award = await insertAchievement(
        db,
        dogId,
        'early_bird',
        dogEarliest,
        null,
      )
      if (award) newAwards.push(award)
    }
  }

  // ── 5. night_howl ─────────────────────────────────────────────────────────

  for (const c of checkins) {
    const msInDay = c.arrived_at - utcDayStart(c.arrived_at)
    const hourOfDay = msInDay / HOUR_MS // floating-point hour in [0, 24)

    const isNightTime =
      hourOfDay >= 21 || // 21:00–24:00
      hourOfDay < 5 //   00:00–05:00

    if (isNightTime) {
      const award = await insertAchievement(
        db,
        dogId,
        'night_howl',
        c.arrived_at,
        null,
      )
      if (award) newAwards.push(award)
    }
  }

  // ── 6. dog_pack_3 ─────────────────────────────────────────────────────────

  // Find all (park_id, hour-window) pairs that contain this dog.
  const dogWindows = new Map<string, { parkId: string; windowStart: number }>()
  for (const c of checkins) {
    const ws = hourWindowStart(c.arrived_at)
    const key = `${c.park_id}::${ws}`
    if (!dogWindows.has(key)) {
      dogWindows.set(key, { parkId: c.park_id, windowStart: ws })
    }
  }

  for (const { parkId, windowStart } of dogWindows.values()) {
    const windowEnd = windowStart + HOUR_MS

    // Find all dogs with verified check-ins in this park+window.
    const { results: windowDogs } = await db
      .prepare(
        `SELECT DISTINCT dog_id, park_id,
                (? / ${HOUR_MS}) * ${HOUR_MS} as window_start,
                arrived_at
         FROM checkins
         WHERE park_id = ? AND verified_at IS NOT NULL
           AND arrived_at >= ? AND arrived_at < ?`,
      )
      .bind(windowStart, parkId, windowStart, windowEnd)
      .all<HourWindowDog>()

    if (windowDogs.length < 3) continue

    // Deduplicate to one row per dog_id (earliest arrived_at in window).
    const uniqueDogIds = Array.from(new Set(windowDogs.map(r => r.dog_id))).sort()
    if (uniqueDogIds.length < 3) continue

    // Check that dogId is in this window's dogs.
    if (!uniqueDogIds.includes(dogId)) continue

    // Verify all pairs are mutual sniffs.
    // Build a set of all (a, b) mutual sniff pairs among these dogs.
    // We need to check every pair: C(n, 2) pairs.
    const pairs: [string, string][] = []
    for (let i = 0; i < uniqueDogIds.length; i++) {
      for (let j = i + 1; j < uniqueDogIds.length; j++) {
        const a = uniqueDogIds[i]
        const b = uniqueDogIds[j]
        // Canonical order: a < b (lexicographic, same as sniffs table constraint).
        pairs.push(a < b ? [a, b] : [b, a])
      }
    }

    // Fetch all mutual sniff edges among these dogs in one query.
    const placeholders = pairs.map(() => '(?, ?)').join(', ')
    const bindValues: string[] = pairs.flat()

    const { results: sniffEdges } = await db
      .prepare(
        `SELECT dog_a_id, dog_b_id FROM sniffs
         WHERE status = 'mutual'
           AND (dog_a_id, dog_b_id) IN (VALUES ${placeholders})`,
      )
      .bind(...bindValues)
      .all<SniffRow>()

    const mutualSet = new Set(sniffEdges.map(e => `${e.dog_a_id}::${e.dog_b_id}`))

    const allMutual = pairs.every(([a, b]) => mutualSet.has(`${a}::${b}`))
    if (!allMutual) continue

    const metadata = JSON.stringify({ dog_ids: uniqueDogIds, park_id: parkId })
    const award = await insertAchievement(
      db,
      dogId,
      'dog_pack_3',
      windowStart,
      metadata,
    )
    if (award) newAwards.push(award)
  }

  return { newAwards }
}
