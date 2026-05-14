// api-me.test.ts — user preferences (email notification prefs) handler coverage
// Covers: auth guard, GET preferences, PATCH partial update, PATCH validation

import { describe, it, expect } from 'vitest'
import { handleMeRoute } from '~/lib/api/me'
import { createMockD1, createMockAuth, makeRequest } from './mock-d1'

const USER_ID = 'user-1'

function makeEnv(db: unknown) {
  return { BARK_DB: db }
}

// ─── Auth guard ───────────────────────────────────────────────────────────────

describe('Me — auth guard', () => {
  it('returns 401 on GET when unauthenticated', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(null)
    const req = makeRequest('GET', '/api/me')
    const res = await handleMeRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(401)
  })

  it('returns 401 on PATCH when unauthenticated', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(null)
    const req = makeRequest('PATCH', '/api/me', { email_buddy_checkins: true })
    const res = await handleMeRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(401)
  })
})

// ─── GET /api/me ──────────────────────────────────────────────────────────────

describe('GET /api/me', () => {
  it('returns email preferences as booleans', async () => {
    const { db } = createMockD1([
      {
        sql: 'FROM "user" WHERE id = ?',
        first: { email_buddy_checkins: 1, email_park_conditions: 0 },
      },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('GET', '/api/me')
    const res = await handleMeRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { email_buddy_checkins: boolean; email_park_conditions: boolean }
    expect(body.email_buddy_checkins).toBe(true)
    expect(body.email_park_conditions).toBe(false)
  })

  it('returns 404 when user row not found', async () => {
    const { db } = createMockD1([
      { sql: 'FROM "user" WHERE id = ?', first: null },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('GET', '/api/me')
    const res = await handleMeRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(404)
  })
})

// ─── PATCH /api/me ────────────────────────────────────────────────────────────

describe('PATCH /api/me', () => {
  it('updates email_buddy_checkins and returns updated prefs', async () => {
    const { db, calls } = createMockD1([
      // SELECT after update
      {
        sql: 'FROM "user" WHERE id = ?',
        first: { email_buddy_checkins: 1, email_park_conditions: 1 },
      },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('PATCH', '/api/me', { email_buddy_checkins: true })
    const res = await handleMeRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { email_buddy_checkins: boolean; email_park_conditions: boolean }
    expect(body.email_buddy_checkins).toBe(true)
    const updateCall = calls.find(c => c.sql.includes('UPDATE "user" SET'))
    expect(updateCall).toBeDefined()
  })

  it('updates email_park_conditions only when specified', async () => {
    const { db, calls } = createMockD1([
      {
        sql: 'FROM "user" WHERE id = ?',
        first: { email_buddy_checkins: 0, email_park_conditions: 0 },
      },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('PATCH', '/api/me', { email_park_conditions: false })
    const res = await handleMeRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const updateCall = calls.find(c =>
      c.sql.includes('UPDATE "user" SET') && c.sql.includes('email_park_conditions'),
    )
    expect(updateCall).toBeDefined()
  })

  it('returns 400 when no valid fields provided', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('PATCH', '/api/me', { unknown_field: true })
    const res = await handleMeRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(400)
  })

  it('returns 400 when field value is not boolean', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('PATCH', '/api/me', { email_buddy_checkins: 'yes' })
    const res = await handleMeRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(400)
  })
})
