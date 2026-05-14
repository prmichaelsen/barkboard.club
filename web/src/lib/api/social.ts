// Social API route handler — FR17 (barks/rebarks/yips/woofs)
// Handles:
//   POST   /api/posts/:postId/rebark         create rebark (no body text)
//   POST   /api/posts/:postId/quote-rebark   create quote-rebark { dogId, text, photoUrl? }
//   POST   /api/posts/:postId/yip            create yip (reply) { dogId, text, photoUrl? }
//   POST   /api/posts/:postId/woof           toggle woof { dogId }
//   DELETE /api/posts/:postId/woof           explicit un-woof { dogId }
//   GET    /api/dogs/:dogId/barkboard        chronological feed for this dog
//   GET    /api/posts/:postId               single post with counts + is_woofed_by_viewer

import { z } from 'zod'
import type { Auth } from '~/lib/auth'
import { moderateImage, R2_PUBLIC_PREFIX } from '~/lib/upload/api/moderate'

export interface Env {
  BARK_DB: D1Database
  ANTHROPIC_API_KEY?: string
  BARK_PHOTOS: R2Bucket
}

// ─── Schemas ────────────────────────────────────────────────────────────────

const QuoteRebarkInput = z.object({
  dogId: z.string().min(1),
  text: z.string().min(1).max(1000),
  photoUrl: z.string().url().optional(),
})

const RebarkInput = z.object({
  dogId: z.string().min(1),
})

const YipInput = z.object({
  dogId: z.string().min(1),
  text: z.string().min(1).max(1000),
  photoUrl: z.string().url().optional(),
})

const WoofInput = z.object({
  dogId: z.string().min(1),
})

// ─── Helpers ────────────────────────────────────────────────────────────────

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

// Returns true if dogA and dogB have a mutual sniff edge.
// sniffs table has CHECK (dog_a_id < dog_b_id), so we handle both orderings.
async function isMutualSniff(db: D1Database, dogA: string, dogB: string): Promise<boolean> {
  const result = await db
    .prepare(`
      SELECT 1 FROM sniffs
      WHERE status = 'mutual'
        AND ((dog_a_id = ? AND dog_b_id = ?) OR (dog_a_id = ? AND dog_b_id = ?))
      LIMIT 1
    `)
    .bind(dogA, dogB, dogB, dogA)
    .first()
  return result !== null
}

// Attaches denormalized counts + is_woofed_by_viewer + allow_rebarks to a post row.
async function decoratePost(
  db: D1Database,
  post: Record<string, unknown>,
  viewerDogId: string | null,
): Promise<Record<string, unknown>> {
  const postId = post.id as string
  const dogId = post.dog_id as string

  const [woofRow, yipRow, rebarkRow, woofedRow, dogRow] = await Promise.all([
    db.prepare('SELECT COUNT(*) AS n FROM woofs WHERE post_id = ?').bind(postId).first<{ n: number }>(),
    db.prepare("SELECT COUNT(*) AS n FROM posts WHERE reply_to_post_id = ? AND deleted_at IS NULL AND kind = 'yip'").bind(postId).first<{ n: number }>(),
    db.prepare("SELECT COUNT(*) AS n FROM posts WHERE reposted_post_id = ? AND deleted_at IS NULL AND kind IN ('rebark','quote_rebark')").bind(postId).first<{ n: number }>(),
    viewerDogId
      ? db.prepare('SELECT 1 FROM woofs WHERE post_id = ? AND dog_id = ?').bind(postId, viewerDogId).first()
      : Promise.resolve(null),
    db.prepare('SELECT allow_rebarks FROM dogs WHERE id = ?').bind(dogId).first<{ allow_rebarks: number }>(),
  ])

  return {
    ...post,
    woof_count: woofRow?.n ?? 0,
    yip_count: yipRow?.n ?? 0,
    rebark_count: rebarkRow?.n ?? 0,
    is_woofed_by_viewer: woofedRow !== null,
    allow_rebarks: dogRow?.allow_rebarks ?? 1,
  }
}

// ─── Route handler ──────────────────────────────────────────────────────────

export async function handleSocialRoute(
  request: Request,
  env: Env,
  auth: Auth,
): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const db = env.BARK_DB

  // ─── GET /api/dogs/:dogId/barkboard ──────────────────────────────────────
  const barkboardMatch = path.match(/^\/api\/dogs\/([^/]+)\/barkboard$/)
  if (request.method === 'GET' && barkboardMatch) {
    const profileDogId = barkboardMatch[1]

    // Resolve viewer's primary dog (optional — for is_woofed_by_viewer + locked-rebark)
    const session = await auth.api.getSession({ headers: request.headers })
    let viewerDogId: string | null = null
    if (session?.user) {
      const vd = await db
        .prepare('SELECT id FROM dogs WHERE owner_user_id = ? AND archived = 0 ORDER BY created_at ASC LIMIT 1')
        .bind(session.user.id)
        .first<{ id: string }>()
      viewerDogId = vd?.id ?? null
    }

    // Profile dog must exist
    const profileDog = await db
      .prepare('SELECT id, name, photo_url, allow_rebarks FROM dogs WHERE id = ? AND archived = 0')
      .bind(profileDogId)
      .first()
    if (!profileDog) return json({ error: 'Dog not found' }, 404)

    // Viewer must have mutual sniff with profile dog (or IS the profile dog) — privacy gate
    const isSelf = viewerDogId === profileDogId
    const canView = isSelf || (viewerDogId ? await isMutualSniff(db, viewerDogId, profileDogId) : false)
    if (!canView) return json({ error: 'Not found' }, 404)

    // Fetch the dog's posts (barks, rebarks, quote_rebarks, yips — all their own)
    const posts = await db
      .prepare(`
        SELECT * FROM posts
        WHERE dog_id = ? AND deleted_at IS NULL
        ORDER BY created_at DESC
        LIMIT 50
      `)
      .bind(profileDogId)
      .all<Record<string, unknown>>()

    // For each post: decorate with counts; for rebarks embed original (with locked-card logic)
    const decorated = await Promise.all(
      posts.results.map(async (post) => {
        const base = await decoratePost(db, post, viewerDogId)

        if (
          (post.kind === 'rebark' || post.kind === 'quote_rebark') &&
          post.reposted_post_id
        ) {
          const original = await db
            .prepare('SELECT * FROM posts WHERE id = ? AND deleted_at IS NULL')
            .bind(post.reposted_post_id as string)
            .first<Record<string, unknown>>()

          if (!original) {
            return { ...base, original_post: null }
          }

          const originalDogId = original.dog_id as string
          const viewerKnowsOriginal =
            viewerDogId === originalDogId ||
            (viewerDogId ? await isMutualSniff(db, viewerDogId, originalDogId) : false)

          if (viewerKnowsOriginal) {
            const originalDog = await db
              .prepare('SELECT id, name, photo_url FROM dogs WHERE id = ?')
              .bind(originalDogId)
              .first<{ id: string; name: string; photo_url: string | null }>()
            return {
              ...base,
              original_post: {
                ...await decoratePost(db, original, viewerDogId),
                dog: originalDog,
                locked: false,
              },
            }
          } else {
            // Locked card: only avatar + name + CTA
            const originalDog = await db
              .prepare('SELECT id, name, photo_url FROM dogs WHERE id = ?')
              .bind(originalDogId)
              .first<{ id: string; name: string; photo_url: string | null }>()
            return {
              ...base,
              original_post: {
                id: original.id,
                dog_id: originalDogId,
                dog: originalDog,
                locked: true,
              },
            }
          }
        }

        return base
      }),
    )

    // Enrich every post with the profile dog's allow_rebarks setting
    const allowRebarks = (profileDog as Record<string, unknown>).allow_rebarks ?? 1
    const enriched = decorated.map(post => ({ ...post, allow_rebarks: allowRebarks }))
    return json(enriched)
  }

  // ─── GET /api/posts/:postId ──────────────────────────────────────────────
  const singlePostMatch = path.match(/^\/api\/posts\/([^/]+)$/)
  if (request.method === 'GET' && singlePostMatch) {
    const postId = singlePostMatch[1]

    const session = await auth.api.getSession({ headers: request.headers })
    let viewerDogId: string | null = null
    if (session?.user) {
      const vd = await db
        .prepare('SELECT id FROM dogs WHERE owner_user_id = ? AND archived = 0 ORDER BY created_at ASC LIMIT 1')
        .bind(session.user.id)
        .first<{ id: string }>()
      viewerDogId = vd?.id ?? null
    }

    const post = await db
      .prepare('SELECT * FROM posts WHERE id = ? AND deleted_at IS NULL')
      .bind(postId)
      .first<Record<string, unknown>>()
    if (!post) return json({ error: 'Not found' }, 404)

    // Privacy gate: viewer must sniff with author (or be author)
    const authorDogId = post.dog_id as string
    const isSelf = viewerDogId === authorDogId
    const canView = isSelf || (viewerDogId ? await isMutualSniff(db, viewerDogId, authorDogId) : false)
    if (!canView) return json({ error: 'Not found' }, 404)

    return json(await decoratePost(db, post, viewerDogId))
  }

  // ─── All write routes require auth ────────────────────────────────────────
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return json({ error: 'Unauthorized' }, 401)
  const userId = session.user.id

  // ─── POST /api/posts/:postId/rebark ──────────────────────────────────────
  const rebarkMatch = path.match(/^\/api\/posts\/([^/]+)\/rebark$/)
  if (request.method === 'POST' && rebarkMatch) {
    const postId = rebarkMatch[1]
    let body: unknown
    try { body = await request.json() } catch { return json({ error: 'Invalid JSON' }, 400) }
    const parsed = RebarkInput.safeParse(body)
    if (!parsed.success) return json({ error: parsed.error.flatten() }, 400)
    const { dogId } = parsed.data

    const dog = await db
      .prepare('SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0')
      .bind(dogId, userId)
      .first()
    if (!dog) return json({ error: 'Dog not found or not owned by you' }, 403)

    const original = await db
      .prepare('SELECT id, dog_id FROM posts WHERE id = ? AND deleted_at IS NULL')
      .bind(postId)
      .first<{ id: string; dog_id: string }>()
    if (!original) return json({ error: 'Post not found' }, 404)

    // Check allow_rebarks on the original author's dog
    const authorDog = await db
      .prepare('SELECT allow_rebarks FROM dogs WHERE id = ?')
      .bind(original.dog_id)
      .first<{ allow_rebarks: number }>()
    if (!authorDog || authorDog.allow_rebarks === 0) {
      return json({ error: 'This dog does not allow rebarks' }, 403)
    }

    const id = crypto.randomUUID()
    const now = Date.now()
    await db
      .prepare(`
        INSERT INTO posts (id, dog_id, text, reposted_post_id, kind, created_at)
        VALUES (?, ?, '', ?, 'rebark', ?)
      `)
      .bind(id, dogId, postId, now)
      .run()

    const post = await db.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first()
    return json(post, 201)
  }

  // ─── POST /api/posts/:postId/quote-rebark ────────────────────────────────
  const quoteRebarkMatch = path.match(/^\/api\/posts\/([^/]+)\/quote-rebark$/)
  if (request.method === 'POST' && quoteRebarkMatch) {
    const postId = quoteRebarkMatch[1]
    let body: unknown
    try { body = await request.json() } catch { return json({ error: 'Invalid JSON' }, 400) }
    const parsed = QuoteRebarkInput.safeParse(body)
    if (!parsed.success) return json({ error: parsed.error.flatten() }, 400)
    const { dogId, text, photoUrl } = parsed.data

    const dog = await db
      .prepare('SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0')
      .bind(dogId, userId)
      .first()
    if (!dog) return json({ error: 'Dog not found or not owned by you' }, 403)

    const original = await db
      .prepare('SELECT id, dog_id FROM posts WHERE id = ? AND deleted_at IS NULL')
      .bind(postId)
      .first<{ id: string; dog_id: string }>()
    if (!original) return json({ error: 'Post not found' }, 404)

    const authorDog = await db
      .prepare('SELECT allow_rebarks FROM dogs WHERE id = ?')
      .bind(original.dog_id)
      .first<{ allow_rebarks: number }>()
    if (!authorDog || authorDog.allow_rebarks === 0) {
      return json({ error: 'This dog does not allow rebarks' }, 403)
    }

    // Moderate photo if provided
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
      .prepare(`
        INSERT INTO posts (id, dog_id, text, photo_url, reposted_post_id, kind, created_at)
        VALUES (?, ?, ?, ?, ?, 'quote_rebark', ?)
      `)
      .bind(id, dogId, text, photoUrl ?? null, postId, now)
      .run()

    const post = await db.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first()
    return json(post, 201)
  }

  // ─── POST /api/posts/:postId/yip ─────────────────────────────────────────
  const yipMatch = path.match(/^\/api\/posts\/([^/]+)\/yip$/)
  if (request.method === 'POST' && yipMatch) {
    const postId = yipMatch[1]
    let body: unknown
    try { body = await request.json() } catch { return json({ error: 'Invalid JSON' }, 400) }
    const parsed = YipInput.safeParse(body)
    if (!parsed.success) return json({ error: parsed.error.flatten() }, 400)
    const { dogId, text, photoUrl } = parsed.data

    const dog = await db
      .prepare('SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0')
      .bind(dogId, userId)
      .first()
    if (!dog) return json({ error: 'Dog not found or not owned by you' }, 403)

    const original = await db
      .prepare('SELECT id, dog_id FROM posts WHERE id = ? AND deleted_at IS NULL')
      .bind(postId)
      .first<{ id: string; dog_id: string }>()
    if (!original) return json({ error: 'Post not found' }, 404)

    // Yipping requires mutual sniff with the original post's author
    const mutualSniff = await isMutualSniff(db, dogId, original.dog_id)
    if (!mutualSniff && dogId !== original.dog_id) {
      return json({ error: 'Not found' }, 404)
    }

    // Moderate photo if provided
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
      .prepare(`
        INSERT INTO posts (id, dog_id, text, photo_url, reply_to_post_id, kind, created_at)
        VALUES (?, ?, ?, ?, ?, 'yip', ?)
      `)
      .bind(id, dogId, text, photoUrl ?? null, postId, now)
      .run()

    const post = await db.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first()
    return json(post, 201)
  }

  // ─── POST /api/posts/:postId/woof — toggle ────────────────────────────────
  const woofPostMatch = path.match(/^\/api\/posts\/([^/]+)\/woof$/)
  if (request.method === 'POST' && woofPostMatch) {
    const postId = woofPostMatch[1]
    let body: unknown
    try { body = await request.json() } catch { return json({ error: 'Invalid JSON' }, 400) }
    const parsed = WoofInput.safeParse(body)
    if (!parsed.success) return json({ error: parsed.error.flatten() }, 400)
    const { dogId } = parsed.data

    const dog = await db
      .prepare('SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0')
      .bind(dogId, userId)
      .first()
    if (!dog) return json({ error: 'Dog not found or not owned by you' }, 403)

    const post = await db
      .prepare('SELECT id, dog_id FROM posts WHERE id = ? AND deleted_at IS NULL')
      .bind(postId)
      .first<{ id: string; dog_id: string }>()
    if (!post) return json({ error: 'Post not found' }, 404)

    // Privacy gate: must sniff with author (or be author)
    const isSelf = dogId === post.dog_id
    if (!isSelf) {
      const mutual = await isMutualSniff(db, dogId, post.dog_id)
      if (!mutual) return json({ error: 'Not found' }, 404)
    }

    // Toggle: check existing woof
    const existing = await db
      .prepare('SELECT 1 FROM woofs WHERE post_id = ? AND dog_id = ?')
      .bind(postId, dogId)
      .first()

    if (existing) {
      // Un-woof
      await db.prepare('DELETE FROM woofs WHERE post_id = ? AND dog_id = ?').bind(postId, dogId).run()
      return json({ woofed: false })
    } else {
      // Woof
      await db
        .prepare('INSERT INTO woofs (post_id, dog_id, created_at) VALUES (?, ?, ?)')
        .bind(postId, dogId, Date.now())
        .run()
      return json({ woofed: true })
    }
  }

  // ─── DELETE /api/posts/:postId/woof — explicit un-woof ───────────────────
  if (request.method === 'DELETE' && woofPostMatch) {
    const postId = woofPostMatch![1]
    let body: unknown
    try { body = await request.json() } catch { return json({ error: 'Invalid JSON' }, 400) }
    const parsed = WoofInput.safeParse(body)
    if (!parsed.success) return json({ error: parsed.error.flatten() }, 400)
    const { dogId } = parsed.data

    const dog = await db
      .prepare('SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0')
      .bind(dogId, userId)
      .first()
    if (!dog) return json({ error: 'Dog not found or not owned by you' }, 403)

    await db.prepare('DELETE FROM woofs WHERE post_id = ? AND dog_id = ?').bind(postId, dogId).run()
    return json({ woofed: false })
  }

  return json({ error: 'Not found' }, 404)
}
