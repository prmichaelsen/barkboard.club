// api-reports.test.ts — FR9 (park condition reports lifecycle)
// Covers: Zod validation, auth guard, insert with correct expires_at, corroboration.

import { vi, describe, it, expect, beforeEach } from 'vitest'

// ── Module mocks (hoisted before imports) ────────────────────────────────────
vi.mock('~/lib/notifications/fanout', () => ({
  notifyConditionChange: vi.fn().mockResolvedValue(undefined),
  notifyBuddyCheckin: vi.fn().mockResolvedValue(undefined),
  notifySniffReceived: vi.fn().mockResolvedValue(undefined),
}))

vi.mock('~/lib/upload/api/moderate', () => ({
  extractPhotoKey: vi.fn().mockReturnValue(null),
  moderateImage: vi.fn().mockResolvedValue({ safe: true }),
}))

import { handleReportsRoute } from '~/lib/api/reports'
import { createMockD1, createMockAuth, makeRequest } from './mock-d1'

// ─── Helpers ─────────────────────────────────────────────────────────────────

const DOG_ID = 'dog-1'
const PARK_ID = 'park-1'
const USER_ID = 'user-1'
const REPORT_ID = 'report-x'

function makeEnv(db: unknown, extras?: Record<string, unknown>) {
  return { BARK_DB: db, ...extras }
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('POST /api/reports — Zod validation', () => {
  it('rejects invalid kind with 400', async () => {
    const { db } = createMockD1([{ sql: 'FROM dogs WHERE', first: { id: DOG_ID } }])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/reports', {
      parkId: PARK_ID,
      reporterDogId: DOG_ID,
      kind: 'weird_smell', // not in valid kinds
    })
    const res = await handleReportsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(400)
  })

  it('rejects missing required fields with 400', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/reports', { kind: 'aggressive_dog' })
    const res = await handleReportsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(400)
  })
})

describe('POST /api/reports — auth guard', () => {
  it('returns 401 when not authenticated', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(null)
    const req = makeRequest('POST', '/api/reports', {
      parkId: PARK_ID,
      reporterDogId: DOG_ID,
      kind: 'aggressive_dog',
    })
    const res = await handleReportsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(401)
  })
})

describe('POST /api/reports — new report insert', () => {
  it('inserts a row with correct expires_at for aggressive_dog (6h)', async () => {
    // aggressive_dog: dropWindowHours = 6
    const fakeReport = {
      id: REPORT_ID,
      park_id: PARK_ID,
      reporter_dog_id: DOG_ID,
      kind: 'aggressive_dog',
      upvotes: 0,
      clear_votes: 0,
      created_at: Date.now(),
      expires_at: Date.now() + 6 * 3600 * 1000,
    }
    const { db, calls } = createMockD1([
      { sql: 'SELECT id FROM dogs WHERE id', first: { id: DOG_ID } },
      { sql: 'SELECT id, upvotes FROM reports', first: null }, // no existing report
      { sql: 'SELECT * FROM reports WHERE id', first: fakeReport },
      { sql: 'SELECT name FROM parks WHERE id', first: { name: 'Test Park' } },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/reports', {
      parkId: PARK_ID,
      reporterDogId: DOG_ID,
      kind: 'aggressive_dog',
    })
    const before = Date.now()
    const res = await handleReportsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(201)

    // Find the INSERT call and check expires_at is now + 6h (±10s)
    const insertCall = calls.find(c => c.sql.includes('INSERT INTO reports'))
    expect(insertCall).toBeDefined()
    const expiresAt = insertCall!.args[7] as number // 8th bind arg
    const expectedExpiry = before + 6 * 3600 * 1000
    expect(expiresAt).toBeGreaterThan(expectedExpiry - 10_000)
    expect(expiresAt).toBeLessThan(expectedExpiry + 10_000)
  })

  it('structural kind (no_water) inserts with null expires_at', async () => {
    const fakeReport = {
      id: REPORT_ID,
      park_id: PARK_ID,
      kind: 'no_water',
      expires_at: null,
    }
    const { db, calls } = createMockD1([
      { sql: 'SELECT id FROM dogs WHERE id', first: { id: DOG_ID } },
      { sql: 'SELECT id, upvotes FROM reports', first: null },
      { sql: 'SELECT * FROM reports WHERE id', first: fakeReport },
      { sql: 'SELECT name FROM parks WHERE id', first: { name: 'Park' } },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/reports', {
      parkId: PARK_ID,
      reporterDogId: DOG_ID,
      kind: 'no_water',
    })
    const res = await handleReportsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(201)

    const insertCall = calls.find(c => c.sql.includes('INSERT INTO reports'))
    expect(insertCall).toBeDefined()
    const expiresAt = insertCall!.args[7] // 8th arg
    expect(expiresAt).toBeNull()
  })

  it('403 when dog does not belong to user', async () => {
    const { db } = createMockD1([
      { sql: 'SELECT id FROM dogs WHERE id', first: null }, // dog not found/owned
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/reports', {
      parkId: PARK_ID,
      reporterDogId: 'someone-elses-dog',
      kind: 'aggressive_dog',
    })
    const res = await handleReportsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(403)
  })
})

describe('POST /api/reports — corroboration (duplicate kind)', () => {
  it('upvotes existing report instead of creating a new row', async () => {
    const existingReport = { id: 'existing-report', upvotes: 2 }
    const updatedReport = { id: 'existing-report', upvotes: 3 }
    const { db, calls } = createMockD1([
      { sql: 'SELECT id FROM dogs WHERE id', first: { id: DOG_ID } },
      { sql: 'SELECT id, upvotes FROM reports', first: existingReport },
      { sql: 'FROM report_upvotes WHERE report_id', first: null }, // not yet upvoted
      { sql: 'SELECT * FROM reports WHERE id', first: updatedReport },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/reports', {
      parkId: PARK_ID,
      reporterDogId: DOG_ID,
      kind: 'aggressive_dog',
    })
    const res = await handleReportsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200) // not 201 — no new row

    // Should have run an UPDATE to increment upvotes
    const updateCall = calls.find(c => c.sql.includes('UPDATE reports SET upvotes'))
    expect(updateCall).toBeDefined()
    // Should NOT have run an INSERT into reports
    const insertCall = calls.find(c => c.sql.includes('INSERT INTO reports'))
    expect(insertCall).toBeUndefined()
  })
})

describe('GET /api/parks/:parkId/reports', () => {
  it('returns active reports for a park (public, no auth needed)', async () => {
    const reportRow = {
      id: 'r1',
      park_id: PARK_ID,
      kind: 'mud',
      note: null,
      photo_url: null,
      created_at: Date.now() - 1000,
      expires_at: Date.now() + 47 * 3600 * 1000,
      upvotes: 1,
      clear_votes: 0,
      cleared_by: null,
      reporter_dog_name: 'Rex',
    }
    const { db } = createMockD1([{ sql: 'FROM reports r', all: [reportRow] }])
    const auth = createMockAuth(null) // public — no auth
    const req = makeRequest('GET', `/api/parks/${PARK_ID}/reports`)
    const res = await handleReportsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as unknown[]
    expect(body).toHaveLength(1)
  })
})
