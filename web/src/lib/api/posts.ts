// Posts API route handler — FR10 (bark-board posts, dog-voice nudge, soft-delete)
// Handles:
//   POST   /api/posts                — create a post
//   DELETE /api/posts/:postId        — soft-delete a post
//   GET    /api/dogs/:dogId/posts    — list posts for a dog (excludes deleted)

import { z } from 'zod'
import type { Auth } from '~/lib/auth'
import { moderateImage, R2_PUBLIC_PREFIX } from '~/lib/upload/api/moderate'

export interface Env {
  BARK_DB: D1Database
  ANTHROPIC_API_KEY?: string
  BARK_PHOTOS: R2Bucket
}

// ─── Schemas ────────────────────────────────────────────────────────────────

const PostInput = z.object({
  dogId: z.string().min(1),
  text: z.string().min(1).max(1000),
  photoUrl: z.string().url().optional(),
  parkId: z.string().optional(),
})

// ─── Helper ─────────────────────────────────────────────────────────────────

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

// ─── Handler ────────────────────────────────────────────────────────────────

export async function handlePostsRoute(
  request: Request,
  env: Env,
  auth: Auth,
): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const db = env.BARK_DB

  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return json({ error: 'Unauthorized' }, 401)
  const userId = session.user.id

  // POST /api/posts — create a post (FR10)
  if (request.method === 'POST' && path === '/api/posts') {
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return json({ error: 'Invalid JSON' }, 400)
    }
    const parsed = PostInput.safeParse(body)
    if (!parsed.success) return json({ error: parsed.error.flatten() }, 400)

    const { dogId, text, photoUrl, parkId } = parsed.data

    // Verify dogId belongs to session user
    const dog = await db
      .prepare('SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0')
      .bind(dogId, userId)
      .first()
    if (!dog) return json({ error: 'Dog not found or not owned by you' }, 403)

    // Moderate photo if provided (FR12)
    if (photoUrl) {
      if (!env.ANTHROPIC_API_KEY) return json({ error: 'Image moderation unavailable' }, 503)
      const photoKey = photoUrl.startsWith(R2_PUBLIC_PREFIX + '/')
        ? photoUrl.slice(R2_PUBLIC_PREFIX.length + 1)
        : null
      if (!photoKey) return json({ error: 'Invalid photo URL' }, 422)
      let modResult
      try {
        modResult = await moderateImage(photoKey, { ANTHROPIC_API_KEY: env.ANTHROPIC_API_KEY, BARK_PHOTOS: env.BARK_PHOTOS })
      } catch {
        return json({ error: 'Image moderation service unavailable, please try again' }, 503)
      }
      if (!modResult.safe) {
        return json({ error: 'Image rejected by content check', reason: modResult.reason }, 422)
      }
    }

    const id = crypto.randomUUID()
    const now = Date.now()

    await db
      .prepare(
        'INSERT INTO posts (id, dog_id, text, photo_url, park_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      )
      .bind(id, dogId, text, photoUrl ?? null, parkId ?? null, now)
      .run()

    const post = await db.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first()
    return json(post, 201)
  }

  // DELETE /api/posts/:postId — soft-delete (FR10)
  const deleteMatch = path.match(/^\/api\/posts\/([^/]+)$/)
  if (request.method === 'DELETE' && deleteMatch) {
    const postId = deleteMatch[1]

    // Verify the post belongs to a dog owned by the session user
    const post = await db
      .prepare(
        `SELECT p.id FROM posts p
         JOIN dogs d ON p.dog_id = d.id
         WHERE p.id = ? AND d.owner_user_id = ? AND p.deleted_at IS NULL`,
      )
      .bind(postId, userId)
      .first()

    if (!post) return json({ error: 'Post not found or not yours' }, 404)

    await db
      .prepare('UPDATE posts SET deleted_at = ? WHERE id = ?')
      .bind(Date.now(), postId)
      .run()

    return json({ ok: true })
  }

  // GET /api/dogs/:dogId/posts — dog timeline (excludes deleted, ordered desc)
  const dogPostsMatch = path.match(/^\/api\/dogs\/([^/]+)\/posts$/)
  if (request.method === 'GET' && dogPostsMatch) {
    const dogId = dogPostsMatch[1]

    // Dog must exist; posts are public (dog-first social surface — FR4)
    const dog = await db.prepare('SELECT id FROM dogs WHERE id = ? AND archived = 0').bind(dogId).first()
    if (!dog) return json({ error: 'Dog not found' }, 404)

    const posts = await db
      .prepare(
        `SELECT * FROM posts
         WHERE dog_id = ? AND deleted_at IS NULL
         ORDER BY created_at DESC
         LIMIT 50`,
      )
      .bind(dogId)
      .all()

    return json(posts.results)
  }

  return json({ error: 'Not found' }, 404)
}
