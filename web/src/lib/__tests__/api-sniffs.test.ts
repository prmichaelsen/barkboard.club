// api-sniffs.test.ts — FR6 (social graph), FR7 (sniff/QR invite)
// Covers: POST /api/sniff/:token — creates mutual sniff edge, dedup guard.

import { vi, describe, it, expect } from 'vitest'

vi.mock('~/lib/notifications/fanout', () => ({
  notifySniffReceived: vi.fn().mockResolvedValue(undefined),
  notifyBuddyCheckin: vi.fn().mockResolvedValue(undefined),
  notifyConditionChange: vi.fn().mockResolvedValue(undefined),
}))

import { handleSniffRoute } from '~/lib/api/sniff-handler'
import { createMockD1, createMockAuth, makeRequest } from './mock-d1'

const TOKEN = 'invite-abc123'
const TARGET_DOG = 'target-dog'
const REQUESTER_DOG = 'requester-dog'
const USER_ID = 'user-1'
const TARGET_USER = 'user-2'

function makeEnv(db: unknown) {
  return { BARK_DB: db }
}

// ─── POST /api/sniff/:token ───────────────────────────────────────────────────

describe('POST /api/sniff/:token — create sniff edge', () => {
  it('returns 401 when unauthenticated', async () => {
    const { db } = createMockD1([
      { sql: 'FROM invites WHERE token', first: { owner_dog_id: TARGET_DOG } },
    ])
    const auth = createMockAuth(null)
    const req = makeRequest('POST', `/api/sniff/${TOKEN}`, { dogId: REQUESTER_DOG })
    const res = await handleSniffRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(401)
  })

  it('returns 404 for unknown token', async () => {
    const { db } = createMockD1([
      { sql: 'FROM invites WHERE token', first: null }, // token not found
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/sniff/bad-token`, { dogId: REQUESTER_DOG })
    const res = await handleSniffRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(404)
  })

  it('creates mutual sniff edge and returns status mutual', async () => {
    // Canonical ordering: requester-dog < target-dog lexicographically
    const dogA = REQUESTER_DOG < TARGET_DOG ? REQUESTER_DOG : TARGET_DOG
    const dogB = REQUESTER_DOG < TARGET_DOG ? TARGET_DOG : REQUESTER_DOG

    const { db, calls } = createMockD1([
      { sql: 'FROM invites WHERE token', first: { owner_dog_id: TARGET_DOG } },
      // Requester owns dog
      { sql: 'FROM dogs WHERE id = ? AND owner_user_id', first: { id: REQUESTER_DOG, name: 'Biscuit', owner_user_id: USER_ID } },
      // No existing edge
      { sql: 'FROM sniffs WHERE dog_a_id = ?', first: null },
      // Target dog owner
      { sql: 'FROM dogs WHERE id = ?', first: { owner_user_id: TARGET_USER } },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/sniff/${TOKEN}`, { dogId: REQUESTER_DOG })
    const res = await handleSniffRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(201)
    const body = await res.json() as { ok: boolean; status: string; alreadySniffed: boolean }
    expect(body.ok).toBe(true)
    expect(body.status).toBe('mutual')
    expect(body.alreadySniffed).toBe(false)

    // Verify INSERT was executed with correct canonical ordering
    const insertCall = calls.find(c => c.sql.includes('INSERT INTO sniffs'))
    expect(insertCall).toBeDefined()
    const [insertedDogA, insertedDogB] = insertCall!.args as string[]
    expect(insertedDogA).toBe(dogA)
    expect(insertedDogB).toBe(dogB)
  })

  it('returns alreadySniffed:true for duplicate sniff', async () => {
    const { db } = createMockD1([
      { sql: 'FROM invites WHERE token', first: { owner_dog_id: TARGET_DOG } },
      { sql: 'FROM dogs WHERE id = ? AND owner_user_id', first: { id: REQUESTER_DOG, name: 'Biscuit', owner_user_id: USER_ID } },
      // Existing edge found
      { sql: 'FROM sniffs WHERE dog_a_id = ?', first: { status: 'mutual' } },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/sniff/${TOKEN}`, { dogId: REQUESTER_DOG })
    const res = await handleSniffRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { alreadySniffed: boolean }
    expect(body.alreadySniffed).toBe(true)
  })

  it('rejects self-sniff with 400', async () => {
    const { db } = createMockD1([
      { sql: 'FROM invites WHERE token', first: { owner_dog_id: TARGET_DOG } },
      { sql: 'FROM dogs WHERE id = ? AND owner_user_id', first: { id: TARGET_DOG, name: 'Self', owner_user_id: USER_ID } },
    ])
    const auth = createMockAuth(USER_ID)
    // requesterDogId === targetDogId → self-sniff
    const req = makeRequest('POST', `/api/sniff/${TOKEN}`, { dogId: TARGET_DOG })
    const res = await handleSniffRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(400)
  })
})
