// api-park-favorites.test.ts — Phase 3 park favorites handler coverage
// Covers: auth guard, park-not-found, GET favorite status, POST upsert, DELETE remove

import { describe, it, expect } from 'vitest'
import { handleParkFavoritesRoute } from '~/lib/api/park-favorites'
import { createMockD1, createMockAuth, makeRequest } from './mock-d1'

const USER_ID = 'user-1'
const PARK_ID = 'park-1'

function makeEnv(db: unknown) {
  return { BARK_DB: db }
}

// ─── Auth guard ───────────────────────────────────────────────────────────────

describe('Park favorites — auth guard', () => {
  it('returns 401 on POST when unauthenticated', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(null)
    const req = makeRequest('POST', `/api/parks/${PARK_ID}/favorite`)
    const res = await handleParkFavoritesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(401)
  })

  it('returns 401 on DELETE when unauthenticated', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(null)
    const req = makeRequest('DELETE', `/api/parks/${PARK_ID}/favorite`)
    const res = await handleParkFavoritesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(401)
  })

  it('returns 401 on GET when unauthenticated', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(null)
    const req = makeRequest('GET', `/api/parks/${PARK_ID}/favorite`)
    const res = await handleParkFavoritesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(401)
  })
})

// ─── Park not found ───────────────────────────────────────────────────────────

describe('Park favorites — park not found', () => {
  it('returns 404 when park does not exist', async () => {
    const { db } = createMockD1([
      { sql: 'FROM parks WHERE id = ?', first: null },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/parks/nonexistent/favorite`)
    const res = await handleParkFavoritesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(404)
  })
})

// ─── GET /api/parks/:id/favorite ─────────────────────────────────────────────

describe('GET /api/parks/:id/favorite', () => {
  it('returns { favorited: true } when user has favorited the park', async () => {
    const { db } = createMockD1([
      { sql: 'FROM parks WHERE id = ?', first: { id: PARK_ID } },
      { sql: 'FROM user_park_favorites WHERE user_id', first: { 1: 1 } },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('GET', `/api/parks/${PARK_ID}/favorite`)
    const res = await handleParkFavoritesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { favorited: boolean }
    expect(body.favorited).toBe(true)
  })

  it('returns { favorited: false } when user has not favorited the park', async () => {
    const { db } = createMockD1([
      { sql: 'FROM parks WHERE id = ?', first: { id: PARK_ID } },
      { sql: 'FROM user_park_favorites WHERE user_id', first: null },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('GET', `/api/parks/${PARK_ID}/favorite`)
    const res = await handleParkFavoritesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { favorited: boolean }
    expect(body.favorited).toBe(false)
  })
})

// ─── POST /api/parks/:id/favorite ────────────────────────────────────────────

describe('POST /api/parks/:id/favorite', () => {
  it('inserts favorite row and returns { favorited: true }', async () => {
    const { db, calls } = createMockD1([
      { sql: 'FROM parks WHERE id = ?', first: { id: PARK_ID } },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/parks/${PARK_ID}/favorite`)
    const res = await handleParkFavoritesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { favorited: boolean }
    expect(body.favorited).toBe(true)
    const insertCall = calls.find(c => c.sql.includes('INSERT OR IGNORE INTO user_park_favorites'))
    expect(insertCall).toBeDefined()
  })
})

// ─── DELETE /api/parks/:id/favorite ──────────────────────────────────────────

describe('DELETE /api/parks/:id/favorite', () => {
  it('deletes favorite row and returns { favorited: false }', async () => {
    const { db, calls } = createMockD1([
      { sql: 'FROM parks WHERE id = ?', first: { id: PARK_ID } },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('DELETE', `/api/parks/${PARK_ID}/favorite`)
    const res = await handleParkFavoritesRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { favorited: boolean }
    expect(body.favorited).toBe(false)
    const deleteCall = calls.find(c => c.sql.includes('DELETE FROM user_park_favorites'))
    expect(deleteCall).toBeDefined()
  })
})
