// api-bark-buddies.test.ts — FR16 (bark-buddy broadcaster-visibility system)
// Covers: auth guard, POST (grant), GET (list), GET feed, DELETE (revoke), PATCH mute.

import { describe, it, expect } from 'vitest'
import { handleBarkBuddiesRoute } from '~/lib/api/bark-buddies'
import { createMockD1, createMockAuth, makeRequest } from './mock-d1'

const USER_ID = 'user-1'
const OTHER_USER = 'user-2'
const DOG_A = 'dog-a'  // broadcaster dog, owned by USER_ID
const DOG_B = 'dog-b'  // audience dog, owned by OTHER_USER

function makeEnv(db: unknown) {
  return { BARK_DB: db }
}

// ─── Auth guard ───────────────────────────────────────────────────────────────

describe('bark-buddies — auth guard', () => {
  it('returns 401 for GET when unauthenticated', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(null)
    const req = makeRequest('GET', '/api/bark-buddies')
    const res = await handleBarkBuddiesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(401)
  })

  it('returns 401 for POST when unauthenticated', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(null)
    const req = makeRequest('POST', '/api/bark-buddies', { broadcasterDogId: DOG_A, audienceDogId: DOG_B })
    const res = await handleBarkBuddiesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(401)
  })

  it('returns 401 for DELETE when unauthenticated', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(null)
    const req = makeRequest('DELETE', '/api/bark-buddies', { broadcasterDogId: DOG_A, audienceDogId: DOG_B })
    const res = await handleBarkBuddiesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(401)
  })

  it('returns 401 for GET /feed when unauthenticated', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(null)
    const req = makeRequest('GET', '/api/bark-buddies/feed')
    const res = await handleBarkBuddiesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(401)
  })
})

// ─── POST /api/bark-buddies ───────────────────────────────────────────────────

describe('POST /api/bark-buddies — broadcaster grants visibility', () => {
  it('returns 400 when broadcasterDogId is missing', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/bark-buddies', { audienceDogId: DOG_B })
    const res = await handleBarkBuddiesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(400)
  })

  it('returns 400 when dog cannot be its own audience', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/bark-buddies', { broadcasterDogId: DOG_A, audienceDogId: DOG_A })
    const res = await handleBarkBuddiesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(400)
  })

  it('returns 404 when broadcaster dog is not owned by session user', async () => {
    const { db } = createMockD1([
      // Broadcaster dog not found under this user
      { sql: 'WHERE id = ? AND owner_user_id = ? AND archived = 0', first: null },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/bark-buddies', { broadcasterDogId: DOG_A, audienceDogId: DOG_B })
    const res = await handleBarkBuddiesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(404)
  })

  it('returns 400 when no mutual sniff edge exists', async () => {
    const { db } = createMockD1([
      // Broadcaster dog owned by user — more specific spec first
      { sql: 'WHERE id = ? AND owner_user_id = ? AND archived = 0', first: { id: DOG_A, owner_user_id: USER_ID } },
      // Audience dog exists
      { sql: 'WHERE id = ? AND archived = 0', first: { id: DOG_B, owner_user_id: OTHER_USER } },
      // No mutual sniff edge
      { sql: "status = 'mutual'", first: null },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/bark-buddies', { broadcasterDogId: DOG_A, audienceDogId: DOG_B })
    const res = await handleBarkBuddiesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(400)
    const body = await res.json() as { error: string }
    expect(body.error).toMatch(/mutual sniff/i)
  })

  it('grants visibility and returns 201 when mutual sniff exists', async () => {
    const { db, calls } = createMockD1([
      { sql: 'WHERE id = ? AND owner_user_id = ? AND archived = 0', first: { id: DOG_A, owner_user_id: USER_ID } },
      { sql: 'WHERE id = ? AND archived = 0', first: { id: DOG_B, owner_user_id: OTHER_USER } },
      { sql: "status = 'mutual'", first: { status: 'mutual' } },
      // INSERT INTO bark_buddies → run() is a no-op in mock, changes defaults to 0
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/bark-buddies', { broadcasterDogId: DOG_A, audienceDogId: DOG_B })
    const res = await handleBarkBuddiesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(201)
    const body = await res.json() as { ok: boolean }
    expect(body.ok).toBe(true)

    // Verify INSERT was issued
    const insertCall = calls.find(c => c.sql.includes('INSERT INTO bark_buddies'))
    expect(insertCall).toBeDefined()
  })
})

// ─── GET /api/bark-buddies ────────────────────────────────────────────────────

describe('GET /api/bark-buddies — list relationships', () => {
  it('returns empty lists when user has no active dogs', async () => {
    const { db } = createMockD1([
      { sql: 'SELECT id FROM dogs WHERE owner_user_id', all: [] },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('GET', '/api/bark-buddies')
    const res = await handleBarkBuddiesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { as_broadcaster: unknown[]; as_audience: unknown[] }
    expect(body.as_broadcaster).toHaveLength(0)
    expect(body.as_audience).toHaveLength(0)
  })

  it('returns as_broadcaster and as_audience arrays for user with dogs', async () => {
    const broadcasterRow = { broadcaster_dog_id: DOG_A, audience_dog_id: DOG_B, created_at: Date.now(), audience_muted: 0 }
    const audienceRow = { broadcaster_dog_id: DOG_B, audience_dog_id: DOG_A, created_at: Date.now(), audience_muted: 0 }
    const { db } = createMockD1([
      { sql: 'SELECT id FROM dogs WHERE owner_user_id', all: [{ id: DOG_A }] },
      // broadcaster_dog_id IN — specific to broadcaster query
      { sql: 'broadcaster_dog_id IN', all: [broadcasterRow] },
      // audience_dog_id IN — specific to audience query
      { sql: 'audience_dog_id IN', all: [audienceRow] },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('GET', '/api/bark-buddies')
    const res = await handleBarkBuddiesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { as_broadcaster: unknown[]; as_audience: unknown[] }
    expect(body.as_broadcaster).toHaveLength(1)
    expect(body.as_audience).toHaveLength(1)
  })
})

// ─── GET /api/bark-buddies/feed ───────────────────────────────────────────────

describe('GET /api/bark-buddies/feed — broadcaster check-in feed', () => {
  it('returns check-ins from broadcasters', async () => {
    const feedRow = {
      id: 'checkin-1',
      dog_id: DOG_B,
      park_id: 'park-1',
      arrived_at: Date.now(),
      departed_at: null,
      eta_label: 'here_now',
      vibe_note: null,
      dog_name: 'Biscuit',
      dog_breed: 'Lab',
      dog_photo_url: null,
      park_name: 'Barton Springs',
    }
    const { db } = createMockD1([
      { sql: 'FROM checkins c', all: [feedRow] },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('GET', '/api/bark-buddies/feed')
    const res = await handleBarkBuddiesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as unknown[]
    expect(body).toHaveLength(1)
    expect((body[0] as { dog_name: string }).dog_name).toBe('Biscuit')
  })

  it('returns empty array when no broadcaster check-ins', async () => {
    const { db } = createMockD1([
      { sql: 'FROM checkins c', all: [] },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('GET', '/api/bark-buddies/feed')
    const res = await handleBarkBuddiesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as unknown[]
    expect(body).toHaveLength(0)
  })
})

// ─── DELETE /api/bark-buddies ─────────────────────────────────────────────────

describe('DELETE /api/bark-buddies — broadcaster revokes grant', () => {
  it('returns 404 when session user does not own the broadcaster dog', async () => {
    const { db } = createMockD1([
      { sql: 'WHERE id = ? AND owner_user_id = ? AND archived = 0', first: null },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('DELETE', '/api/bark-buddies', { broadcasterDogId: DOG_A, audienceDogId: DOG_B })
    const res = await handleBarkBuddiesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(404)
  })

  it('revokes grant and returns ok:true when broadcaster is the session user', async () => {
    const { db, calls } = createMockD1([
      { sql: 'WHERE id = ? AND owner_user_id = ? AND archived = 0', first: { id: DOG_A } },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('DELETE', '/api/bark-buddies', { broadcasterDogId: DOG_A, audienceDogId: DOG_B })
    const res = await handleBarkBuddiesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { ok: boolean }
    expect(body.ok).toBe(true)

    const deleteCall = calls.find(c => c.sql.includes('DELETE FROM bark_buddies'))
    expect(deleteCall).toBeDefined()
  })
})

// ─── PATCH /api/bark-buddies/mute ────────────────────────────────────────────

describe('PATCH /api/bark-buddies/mute — audience toggles mute', () => {
  it('returns 404 when session user does not own audience dog', async () => {
    const { db } = createMockD1([
      { sql: 'WHERE id = ? AND owner_user_id = ? AND archived = 0', first: null },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('PATCH', '/api/bark-buddies/mute', {
      broadcasterDogId: DOG_A,
      audienceDogId: DOG_B,
      muted: true,
    })
    const res = await handleBarkBuddiesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(404)
  })

  it('sets mute flag and returns ok:true', async () => {
    const { db, calls } = createMockD1([
      { sql: 'WHERE id = ? AND owner_user_id = ? AND archived = 0', first: { id: DOG_B } },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('PATCH', '/api/bark-buddies/mute', {
      broadcasterDogId: DOG_A,
      audienceDogId: DOG_B,
      muted: true,
    })
    const res = await handleBarkBuddiesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { ok: boolean }
    expect(body.ok).toBe(true)

    const updateCall = calls.find(c => c.sql.includes('UPDATE bark_buddies SET audience_muted'))
    expect(updateCall).toBeDefined()
    // muted=true → audience_muted=1 → args[0] should be 1
    expect(updateCall!.args[0]).toBe(1)
  })
})
