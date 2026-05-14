// api-social.test.ts — FR17 (rebarks, woofs, yips, quote-rebarks)
// Covers: auth guard, POST rebark (allow_rebarks guard), POST woof toggle,
//         POST quote-rebark, POST yip, locked-rebark card.

import { describe, it, expect } from 'vitest'
import { handleSocialRoute } from '~/lib/api/social'
import { createMockD1, createMockAuth, makeRequest } from './mock-d1'

const USER_ID = 'user-1'
const DOG_A = 'dog-a'   // owned by USER_ID
const DOG_B = 'dog-b'   // another user's dog (for locked-rebark tests)
const POST_ID = 'post-1'
const NEW_POST_ID = 'new-post-1'

function makeEnv(db: unknown) {
  return { BARK_DB: db }
}

// ─── Auth guard ───────────────────────────────────────────────────────────────

describe('social write routes — auth guard', () => {
  it('returns 401 for POST /rebark when unauthenticated', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(null)
    const req = makeRequest('POST', `/api/posts/${POST_ID}/rebark`, { dogId: DOG_A })
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(401)
  })

  it('returns 401 for POST /woof when unauthenticated', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(null)
    const req = makeRequest('POST', `/api/posts/${POST_ID}/woof`, { dogId: DOG_A })
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(401)
  })

  it('returns 401 for POST /yip when unauthenticated', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(null)
    const req = makeRequest('POST', `/api/posts/${POST_ID}/yip`, { dogId: DOG_A, text: 'woof!' })
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(401)
  })

  it('returns 401 for POST /quote-rebark when unauthenticated', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(null)
    const req = makeRequest('POST', `/api/posts/${POST_ID}/quote-rebark`, { dogId: DOG_A, text: 'love this' })
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(401)
  })
})

// ─── POST /api/posts/:postId/rebark ──────────────────────────────────────────

describe('POST /api/posts/:postId/rebark', () => {
  it('returns 403 when dog not owned by session user', async () => {
    const { db } = createMockD1([
      // Dog not found under this user
      { sql: 'SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0', first: null },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/posts/${POST_ID}/rebark`, { dogId: DOG_A })
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(403)
  })

  it('returns 403 when original dog does not allow rebarks', async () => {
    const { db } = createMockD1([
      { sql: 'SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0', first: { id: DOG_A } },
      { sql: 'SELECT id, dog_id FROM posts WHERE id = ? AND deleted_at IS NULL', first: { id: POST_ID, dog_id: DOG_B } },
      { sql: 'SELECT allow_rebarks FROM dogs WHERE id = ?', first: { allow_rebarks: 0 } },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/posts/${POST_ID}/rebark`, { dogId: DOG_A })
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(403)
    const body = await res.json() as { error: string }
    expect(body.error).toMatch(/allow rebarks/i)
  })

  it('creates rebark and returns 201 when rebarks are allowed', async () => {
    const newPost = { id: NEW_POST_ID, dog_id: DOG_A, text: '', kind: 'rebark', reposted_post_id: POST_ID }
    const { db, calls } = createMockD1([
      { sql: 'SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0', first: { id: DOG_A } },
      { sql: 'SELECT id, dog_id FROM posts WHERE id = ? AND deleted_at IS NULL', first: { id: POST_ID, dog_id: DOG_B } },
      { sql: 'SELECT allow_rebarks FROM dogs WHERE id = ?', first: { allow_rebarks: 1 } },
      // INSERT INTO posts → run()
      { sql: 'INSERT INTO posts', changes: 1 },
      // Fetch new post
      { sql: 'SELECT * FROM posts WHERE id = ?', first: newPost },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/posts/${POST_ID}/rebark`, { dogId: DOG_A })
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(201)

    const insertCall = calls.find(c => c.sql.includes("'rebark'"))
    expect(insertCall).toBeDefined()
  })

  it('returns 404 when original post not found', async () => {
    const { db } = createMockD1([
      { sql: 'SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0', first: { id: DOG_A } },
      { sql: 'SELECT id, dog_id FROM posts WHERE id = ? AND deleted_at IS NULL', first: null },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/posts/${POST_ID}/rebark`, { dogId: DOG_A })
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(404)
  })
})

// ─── POST /api/posts/:postId/quote-rebark ────────────────────────────────────

describe('POST /api/posts/:postId/quote-rebark', () => {
  it('creates quote-rebark with text and returns 201', async () => {
    const newPost = { id: NEW_POST_ID, dog_id: DOG_A, text: 'great bark!', kind: 'quote_rebark', reposted_post_id: POST_ID }
    const { db, calls } = createMockD1([
      { sql: 'SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0', first: { id: DOG_A } },
      { sql: 'SELECT id, dog_id FROM posts WHERE id = ? AND deleted_at IS NULL', first: { id: POST_ID, dog_id: DOG_B } },
      { sql: 'SELECT allow_rebarks FROM dogs WHERE id = ?', first: { allow_rebarks: 1 } },
      { sql: 'INSERT INTO posts', changes: 1 },
      { sql: 'SELECT * FROM posts WHERE id = ?', first: newPost },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/posts/${POST_ID}/quote-rebark`, {
      dogId: DOG_A,
      text: 'great bark!',
    })
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(201)
    const body = await res.json() as { text: string }
    expect(body.text).toBe('great bark!')

    const insertCall = calls.find(c => c.sql.includes("'quote_rebark'"))
    expect(insertCall).toBeDefined()
  })

  it('returns 400 when text is missing', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/posts/${POST_ID}/quote-rebark`, { dogId: DOG_A })
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(400)
  })

  it('returns 403 when allow_rebarks = 0', async () => {
    const { db } = createMockD1([
      { sql: 'SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0', first: { id: DOG_A } },
      { sql: 'SELECT id, dog_id FROM posts WHERE id = ? AND deleted_at IS NULL', first: { id: POST_ID, dog_id: DOG_B } },
      { sql: 'SELECT allow_rebarks FROM dogs WHERE id = ?', first: { allow_rebarks: 0 } },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/posts/${POST_ID}/quote-rebark`, {
      dogId: DOG_A,
      text: 'nice!',
    })
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(403)
  })
})

// ─── POST /api/posts/:postId/woof ────────────────────────────────────────────

describe('POST /api/posts/:postId/woof — woof toggle', () => {
  // Use DOG_A as both viewer and author (isSelf=true) to skip the sniff check.

  it('adds woof and returns woofed:true when not yet woofed', async () => {
    const { db, calls } = createMockD1([
      { sql: 'SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0', first: { id: DOG_A } },
      // Post authored by same dog (isSelf → skip sniff check)
      { sql: 'SELECT id, dog_id FROM posts WHERE id = ? AND deleted_at IS NULL', first: { id: POST_ID, dog_id: DOG_A } },
      // No existing woof
      { sql: 'FROM woofs WHERE post_id = ? AND dog_id = ?', first: null },
      // INSERT INTO woofs
      { sql: 'INSERT INTO woofs', changes: 1 },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/posts/${POST_ID}/woof`, { dogId: DOG_A })
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { woofed: boolean }
    expect(body.woofed).toBe(true)

    const insertCall = calls.find(c => c.sql.includes('INSERT INTO woofs'))
    expect(insertCall).toBeDefined()
  })

  it('removes woof and returns woofed:false when already woofed (toggle off)', async () => {
    const { db, calls } = createMockD1([
      { sql: 'SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0', first: { id: DOG_A } },
      { sql: 'SELECT id, dog_id FROM posts WHERE id = ? AND deleted_at IS NULL', first: { id: POST_ID, dog_id: DOG_A } },
      // Existing woof found — triggers un-woof
      { sql: 'FROM woofs WHERE post_id = ? AND dog_id = ?', first: { '1': 1 } },
      { sql: 'DELETE FROM woofs', changes: 1 },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/posts/${POST_ID}/woof`, { dogId: DOG_A })
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { woofed: boolean }
    expect(body.woofed).toBe(false)

    const deleteCall = calls.find(c => c.sql.includes('DELETE FROM woofs'))
    expect(deleteCall).toBeDefined()
  })

  it('returns 404 when viewer has no mutual sniff with author', async () => {
    // DOG_A tries to woof DOG_B's post but no mutual sniff
    const { db } = createMockD1([
      { sql: 'SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0', first: { id: DOG_A } },
      // Post authored by different dog
      { sql: 'SELECT id, dog_id FROM posts WHERE id = ? AND deleted_at IS NULL', first: { id: POST_ID, dog_id: DOG_B } },
      // No mutual sniff
      { sql: 'FROM sniffs', first: null },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/posts/${POST_ID}/woof`, { dogId: DOG_A })
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(404)
  })
})

// ─── DELETE /api/posts/:postId/woof — explicit un-woof ───────────────────────

describe('DELETE /api/posts/:postId/woof — explicit un-woof', () => {
  it('removes woof and returns woofed:false', async () => {
    const { db, calls } = createMockD1([
      { sql: 'SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0', first: { id: DOG_A } },
      { sql: 'DELETE FROM woofs', changes: 1 },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('DELETE', `/api/posts/${POST_ID}/woof`, { dogId: DOG_A })
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as { woofed: boolean }
    expect(body.woofed).toBe(false)

    const deleteCall = calls.find(c => c.sql.includes('DELETE FROM woofs'))
    expect(deleteCall).toBeDefined()
  })
})

// ─── POST /api/posts/:postId/yip ─────────────────────────────────────────────

describe('POST /api/posts/:postId/yip — yip (reply)', () => {
  it('creates yip on own post (no sniff check) and returns 201', async () => {
    const newPost = { id: NEW_POST_ID, dog_id: DOG_A, text: 'agreed!', kind: 'yip' }
    const { db, calls } = createMockD1([
      { sql: 'SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0', first: { id: DOG_A } },
      // Post authored by same dog → sniff check skipped
      { sql: 'SELECT id, dog_id FROM posts WHERE id = ? AND deleted_at IS NULL', first: { id: POST_ID, dog_id: DOG_A } },
      // No sniff query needed (isSelf)
      { sql: 'INSERT INTO posts', changes: 1 },
      { sql: 'SELECT * FROM posts WHERE id = ?', first: newPost },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/posts/${POST_ID}/yip`, { dogId: DOG_A, text: 'agreed!' })
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(201)

    const insertCall = calls.find(c => c.sql.includes("'yip'"))
    expect(insertCall).toBeDefined()
  })

  it('returns 404 when viewer has no mutual sniff with yip author', async () => {
    const { db } = createMockD1([
      { sql: 'SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0', first: { id: DOG_A } },
      // Post by DOG_B (different dog)
      { sql: 'SELECT id, dog_id FROM posts WHERE id = ? AND deleted_at IS NULL', first: { id: POST_ID, dog_id: DOG_B } },
      // No mutual sniff
      { sql: 'FROM sniffs', first: null },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/posts/${POST_ID}/yip`, { dogId: DOG_A, text: 'woof!' })
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(404)
  })

  it('returns 400 when text is missing', async () => {
    const { db } = createMockD1([])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('POST', `/api/posts/${POST_ID}/yip`, { dogId: DOG_A })
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(400)
  })
})

// ─── GET /api/dogs/:dogId/barkboard — locked-rebark card ─────────────────────

describe('GET /api/dogs/:dogId/barkboard — locked-rebark card', () => {
  // Viewer owns DOG_A = profileDog (isSelf → bypasses first sniff check).
  // The board has one rebark post whose original was authored by DOG_B.
  // Viewer has no mutual sniff with DOG_B → original_post.locked = true.

  it('returns locked card when viewer has no mutual sniff with original author', async () => {
    const ORIGINAL_ID = 'orig-post-1'
    const rebarkPost = {
      id: NEW_POST_ID,
      dog_id: DOG_A,
      kind: 'rebark',
      text: '',
      reposted_post_id: ORIGINAL_ID,
      created_at: Date.now() - 1000,
      deleted_at: null,
    }
    const originalPost = {
      id: ORIGINAL_ID,
      dog_id: DOG_B,
      kind: 'bark',
      text: 'Original bark!',
      reposted_post_id: null,
      created_at: Date.now() - 5000,
      deleted_at: null,
    }
    const { db } = createMockD1([
      // Viewer's primary dog (SELECT id FROM dogs WHERE owner_user_id … ORDER BY created_at ASC LIMIT 1)
      { sql: 'ORDER BY created_at ASC LIMIT 1', first: { id: DOG_A } },
      // Profile dog check — canView (SELECT … allow_rebarks FROM dogs WHERE id = ? AND archived = 0)
      { sql: 'allow_rebarks FROM dogs WHERE id = ? AND archived', first: { id: DOG_A, name: 'Viewer', photo_url: null, allow_rebarks: 1 } },
      // isSelf = true → no sniff query for canView
      // Posts list for profileDog (multi-line template — match by WHERE clause, not ORDER BY line)
      { sql: 'WHERE dog_id = ? AND deleted_at IS NULL', all: [rebarkPost] },
      // decoratePost — woof count
      { sql: 'COUNT(*) AS n FROM woofs WHERE post_id', first: { n: 0 } },
      // decoratePost — yip count
      { sql: "reply_to_post_id = ? AND deleted_at IS NULL AND kind = 'yip'", first: { n: 0 } },
      // decoratePost — rebark count
      { sql: 'reposted_post_id = ? AND deleted_at IS NULL AND kind IN', first: { n: 0 } },
      // decoratePost — is_woofed_by_viewer
      { sql: 'FROM woofs WHERE post_id = ? AND dog_id = ?', first: null },
      // decoratePost — allow_rebarks from rebark post's dog (DOG_A)
      { sql: 'allow_rebarks FROM dogs WHERE id = ?', first: { allow_rebarks: 1 } },
      // Original post lookup
      { sql: 'FROM posts WHERE id = ? AND deleted_at IS NULL', first: originalPost },
      // viewerKnowsOriginal — no mutual sniff → locked
      { sql: 'FROM sniffs', first: null },
      // Original dog for locked card avatar
      { sql: 'id, name, photo_url FROM dogs WHERE id = ?', first: { id: DOG_B, name: 'Other Dog', photo_url: null } },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('GET', `/api/dogs/${DOG_A}/barkboard`)
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(200)
    const body = await res.json() as Array<{ original_post: { locked: boolean; dog: { name: string } } }>
    expect(body).toHaveLength(1)
    expect(body[0].original_post).toBeDefined()
    expect(body[0].original_post.locked).toBe(true)
    expect(body[0].original_post.dog.name).toBe('Other Dog')
  })

  it('returns 404 when profile dog does not exist', async () => {
    const { db } = createMockD1([
      { sql: 'ORDER BY created_at ASC LIMIT 1', first: { id: DOG_A } },
      // Profile dog not found
      { sql: 'allow_rebarks FROM dogs WHERE id = ? AND archived', first: null },
    ])
    const auth = createMockAuth(USER_ID)
    const req = makeRequest('GET', `/api/dogs/nonexistent/barkboard`)
    const res = await handleSocialRoute(req, makeEnv(db) as never, auth as never)
    expect(res.status).toBe(404)
  })
})
