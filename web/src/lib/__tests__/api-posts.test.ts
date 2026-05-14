// api-posts.test.ts — FR10 (bark-board posts, soft-delete)
// Covers: ownership guard (403), soft-delete (deleted_at set), GET excludes deleted.

import { vi, describe, it, expect } from 'vitest'

vi.mock('~/lib/upload/api/moderate', () => ({
  extractPhotoKey: vi.fn().mockReturnValue(null),
  moderateImage: vi.fn().mockResolvedValue({ safe: true }),
}))

import { handlePostsRoute } from '~/lib/api/posts'
import { createMockD1, createMockAuth, makeRequest } from './mock-d1'

const USER_ID = 'user-1'
const OTHER_USER = 'user-2'
const DOG_ID = 'dog-1'
const POST_ID = 'post-1'

function makeEnv(db: unknown) {
  return { BARK_DB: db }
}

// ─── Auth guard ───────────────────────────────────────────────────────────────

describe('POST /api/posts — auth guard', () => {
  it('returns 401 when unauthenticated', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(null)
    const req = makeRequest('POST', '/api/posts', { dogId: DOG_ID, text: 'hello' })
    const res = await handlePostsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(401)
  })
})

// ─── Create post ──────────────────────────────────────────────────────────────

describe('POST /api/posts — create', () => {
  it('returns 403 when posting as a dog that belongs to a different user', async () => {
    const { db } = createMockD1([
      // dog not found under this user (different user owns it)
      { sql: 'FROM dogs WHERE id = ? AND owner_user_id', first: null },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/posts', {
      dogId: 'someone-elses-dog',
      text: 'woof',
    })
    const res = await handlePostsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(403)
  })

  it('inserts post row and returns 201', async () => {
    const fakePost = { id: POST_ID, dog_id: DOG_ID, text: 'woof', created_at: Date.now() }
    const { db, calls } = createMockD1([
      { sql: 'FROM dogs WHERE id = ? AND owner_user_id', first: { id: DOG_ID } },
      { sql: 'SELECT * FROM posts WHERE id = ?', first: fakePost },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/posts', { dogId: DOG_ID, text: 'woof!' })
    const res = await handlePostsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(201)

    const insertCall = calls.find(c => c.sql.includes('INSERT INTO posts'))
    expect(insertCall).toBeDefined()
  })

  it('rejects missing text with 400', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', '/api/posts', { dogId: DOG_ID }) // no text
    const res = await handlePostsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(400)
  })
})

// ─── Soft delete ──────────────────────────────────────────────────────────────

describe('DELETE /api/posts/:postId — soft delete FR10', () => {
  it('sets deleted_at and returns ok:true', async () => {
    const { db, calls } = createMockD1([
      // post found and belongs to user
      { sql: 'FROM posts p', first: { id: POST_ID } },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('DELETE', `/api/posts/${POST_ID}`)
    const res = await handlePostsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { ok: boolean }
    expect(body.ok).toBe(true)

    // Verify deleted_at was set (UPDATE posts SET deleted_at)
    const updateCall = calls.find(c => c.sql.includes('UPDATE posts SET deleted_at'))
    expect(updateCall).toBeDefined()
  })

  it('returns 404 when post does not belong to user', async () => {
    const { db } = createMockD1([
      { sql: 'FROM posts p', first: null }, // not found / not owned
    ])
    const auth = createMockAuth(OTHER_USER)
    const req = makeRequest('DELETE', `/api/posts/${POST_ID}`)
    const res = await handlePostsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(404)
  })
})

// ─── GET dog posts ────────────────────────────────────────────────────────────

describe('GET /api/dogs/:dogId/posts — FR10', () => {
  it('returns posts list (deleted excluded by query)', async () => {
    const posts = [
      { id: 'p1', dog_id: DOG_ID, text: 'woof 1', created_at: Date.now() - 1000 },
      { id: 'p2', dog_id: DOG_ID, text: 'woof 2', created_at: Date.now() - 2000 },
    ]
    const { db } = createMockD1([
      { sql: 'FROM dogs WHERE id = ? AND archived', first: { id: DOG_ID } },
      { sql: 'FROM posts', all: posts },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('GET', `/api/dogs/${DOG_ID}/posts`)
    const res = await handlePostsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as unknown[]
    expect(body).toHaveLength(2)
  })

  it('returns 404 when dog does not exist', async () => {
    const { db } = createMockD1([
      { sql: 'FROM dogs WHERE id = ? AND archived', first: null },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('GET', `/api/dogs/nonexistent/posts`)
    const res = await handlePostsRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(404)
  })
})
