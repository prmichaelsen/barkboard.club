// api-checkins.test.ts — FR8 (per-dog check-ins, heatmap) + FR18 (verified visits)
// Covers: Zod validation (dogIds bounds), auth guard, insert, depart.

import { vi, describe, it, expect } from 'vitest'

vi.mock('~/lib/notifications/fanout', () => ({
  notifyBuddyCheckin: vi.fn().mockResolvedValue(undefined),
  notifyConditionChange: vi.fn().mockResolvedValue(undefined),
  notifySniffReceived: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('~/lib/achievements/compute', () => ({
  computeAchievements: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('~/lib/upload/api/extract-exif', () => ({
  extractExifGpsFromUrl: vi.fn().mockResolvedValue(null),
}))

import { handleCheckinsRoute } from '~/lib/api/checkins'
import { createMockD1, createMockAuth, makeRequest } from './mock-d1'

const USER_ID = 'user-1'
const DOG_ID = 'dog-1'
const PARK_ID = 'park-1'
const CHECKIN_ID = 'checkin-1'

function makeEnv(db: unknown) {
  return { BARK_DB: db }
}

// ─── Zod validation ──────────────────────────────────────────────────────────

describe('POST /api/checkins — Zod validation', () => {
  it('rejects empty dogIds array with 400', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/checkins', {
      parkId: PARK_ID,
      dogIds: [],
      etaLabel: 'here_now',
    })
    const res = await handleCheckinsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(400)
  })

  it('rejects dogIds array with 21 items with 400', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/checkins', {
      parkId: PARK_ID,
      dogIds: Array.from({ length: 21 }, (_, i) => `dog-${i}`),
      etaLabel: 'here_now',
    })
    const res = await handleCheckinsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(400)
  })

  it('rejects invalid etaLabel with 400', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/checkins', {
      parkId: PARK_ID,
      dogIds: [DOG_ID],
      etaLabel: 'in_2_hours', // not a valid label
    })
    const res = await handleCheckinsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(400)
  })
})

// ─── Auth guard ───────────────────────────────────────────────────────────────

describe('POST /api/checkins — auth guard', () => {
  it('returns 401 when unauthenticated', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(null)
    const req = makeRequest('POST', '/api/checkins', {
      parkId: PARK_ID,
      dogIds: [DOG_ID],
      etaLabel: 'here_now',
    })
    const res = await handleCheckinsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(401)
  })
})

// ─── Insert check-in ──────────────────────────────────────────────────────────

describe('POST /api/checkins — insert', () => {
  it('creates one checkin row per dog', async () => {
    const fakeCheckin = {
      id: CHECKIN_ID,
      dog_id: DOG_ID,
      park_id: PARK_ID,
      arrived_at: Date.now(),
      departed_at: null,
    }
    const { db, calls } = createMockD1([
      // Ownership check — all dogIds owned
      { sql: 'FROM dogs WHERE id IN', all: [{ id: DOG_ID, name: 'Rex' }] },
      // Park exists
      { sql: 'FROM parks WHERE id = ?', first: { id: PARK_ID, name: 'Test Park', lat: null, lng: null } },
      // SELECT after INSERT
      { sql: 'SELECT * FROM checkins WHERE id = ?', first: fakeCheckin },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/checkins', {
      parkId: PARK_ID,
      dogIds: [DOG_ID],
      etaLabel: 'here_now',
    })
    const res = await handleCheckinsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(201)
    const body = await res.json() as unknown[]
    expect(body).toHaveLength(1)

    // Verify INSERT was executed
    const insertCall = calls.find(c => c.sql.includes('INSERT INTO checkins'))
    expect(insertCall).toBeDefined()
  })

  it('returns 403 when dogIds not all owned by user', async () => {
    const { db } = createMockD1([
      // Only 0 owned dogs returned (ownership check fails)
      { sql: 'FROM dogs WHERE id IN', all: [] },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/checkins', {
      parkId: PARK_ID,
      dogIds: [DOG_ID, 'unowned-dog'],
      etaLabel: 'here_now',
    })
    const res = await handleCheckinsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(403)
  })
})

// ─── Depart ───────────────────────────────────────────────────────────────────

describe('POST /api/checkins/:id/depart — FR8', () => {
  it('sets departed_at and returns ok:true', async () => {
    const { db, calls } = createMockD1([
      { sql: 'FROM checkins c', first: { id: CHECKIN_ID, dog_id: DOG_ID } },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/checkins/${CHECKIN_ID}/depart`)
    const res = await handleCheckinsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { ok: boolean }
    expect(body.ok).toBe(true)

    // Verify departed_at was set
    const updateCall = calls.find(c => c.sql.includes('UPDATE checkins SET departed_at'))
    expect(updateCall).toBeDefined()
  })

  it('returns 404 when checkin not found or not owned', async () => {
    const { db } = createMockD1([
      { sql: 'FROM checkins c', first: null },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/checkins/nonexistent/depart`)
    const res = await handleCheckinsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(404)
  })
})

// ─── Public park checkins ────────────────────────────────────────────────────

describe('GET /api/parks/:parkId/checkins — public', () => {
  it('returns active checkins (no auth required)', async () => {
    const row = {
      id: CHECKIN_ID,
      dog_id: DOG_ID,
      dog_name: 'Rex',
      dog_breed: 'Lab',
      dog_photo_url: null,
      eta_label: 'here_now',
      vibe_note: null,
      arrived_at: Date.now() - 60_000,
    }
    const { db } = createMockD1([
      { sql: 'FROM checkins c', all: [row] },
    ])
    const auth = createMockAuth(null) // public
    const req = makeRequest('GET', `/api/parks/${PARK_ID}/checkins`)
    const res = await handleCheckinsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as unknown[]
    expect(body).toHaveLength(1)
  })
})
