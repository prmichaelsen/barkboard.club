// api-notifications.test.ts — FR15 (notifications) handler coverage
// Covers: auth guard, GET list, GET unread-count, POST read, POST read-all

import { describe, it, expect } from 'vitest'
import { handleNotificationsRoute } from '~/lib/api/notifications'
import { createMockD1, createMockAuth, makeRequest } from './mock-d1'

const USER_ID = 'user-1'

function makeEnv(db: unknown) {
  return { BARK_DB: db }
}

// ─── Auth guard ───────────────────────────────────────────────────────────────

describe('GET /api/notifications — auth guard', () => {
  it('returns 401 when unauthenticated', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(null)
    const req = makeRequest('GET', '/api/notifications')
    const res = await handleNotificationsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(401)
  })
})

describe('GET /api/notifications/unread-count — auth guard', () => {
  it('returns 401 when unauthenticated', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(null)
    const req = makeRequest('GET', '/api/notifications/unread-count')
    const res = await handleNotificationsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(401)
  })
})

// ─── GET /api/notifications ──────────────────────────────────────────────────

describe('GET /api/notifications', () => {
  it('returns 200 with notification array', async () => {
    const row = {
      id: 'notif-1',
      kind: 'buddy_checkin',
      payload_json: JSON.stringify({ text: 'Rex checked in at Test Park', parkName: 'Test Park' }),
      created_at: Date.now() - 60_000,
      read_at: null,
    }
    const { db } = createMockD1([
      { sql: 'FROM user_notifications', all: [row] },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('GET', '/api/notifications')
    const res = await handleNotificationsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as Array<{ id: string; kind: string; text: string; read_at: null }>
    expect(body).toHaveLength(1)
    expect(body[0].id).toBe('notif-1')
    expect(body[0].kind).toBe('buddy_checkin')
    expect(body[0].text).toBe('Rex checked in at Test Park')
    expect(body[0].read_at).toBeNull()
  })

  it('returns empty array when user has no notifications', async () => {
    const { db } = createMockD1([
      { sql: 'FROM user_notifications', all: [] },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('GET', '/api/notifications')
    const res = await handleNotificationsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as unknown[]
    expect(body).toHaveLength(0)
  })
})

// ─── GET /api/notifications/unread-count ─────────────────────────────────────

describe('GET /api/notifications/unread-count', () => {
  it('returns { count: N } for unread notifications', async () => {
    const { db } = createMockD1([
      { sql: 'FROM user_notifications', first: { count: 5 } },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('GET', '/api/notifications/unread-count')
    const res = await handleNotificationsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { count: number }
    expect(body.count).toBe(5)
  })

  it('returns { count: 0 } when no unread notifications', async () => {
    const { db } = createMockD1([
      { sql: 'FROM user_notifications', first: { count: 0 } },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('GET', '/api/notifications/unread-count')
    const res = await handleNotificationsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { count: number }
    expect(body.count).toBe(0)
  })
})

// ─── POST /api/notifications/read ────────────────────────────────────────────

describe('POST /api/notifications/read', () => {
  it('marks specified notifications as read, returns ok:true', async () => {
    const { db, calls } = createMockD1([])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/notifications/read', { ids: ['notif-1', 'notif-2'] })
    const res = await handleNotificationsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { ok: boolean }
    expect(body.ok).toBe(true)
    const updateCall = calls.find(c => c.sql.includes('UPDATE user_notifications SET read_at'))
    expect(updateCall).toBeDefined()
  })

  it('returns 400 when ids is empty array', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/notifications/read', { ids: [] })
    const res = await handleNotificationsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(400)
  })

  it('returns 400 when ids is missing', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/notifications/read', {})
    const res = await handleNotificationsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(400)
  })
})

// ─── POST /api/notifications/read-all ────────────────────────────────────────

describe('POST /api/notifications/read-all', () => {
  it('marks all unread notifications as read, returns ok:true', async () => {
    const { db, calls } = createMockD1([])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/notifications/read-all')
    const res = await handleNotificationsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { ok: boolean }
    expect(body.ok).toBe(true)
    const updateCall = calls.find(c =>
      c.sql.includes('UPDATE user_notifications SET read_at') &&
      c.sql.includes('WHERE user_id = ?'),
    )
    expect(updateCall).toBeDefined()
  })
})
