// Dog API route handler — FR3 (multi-dog households) + FR4 (dog-first social surface) + FR6 (invites)
// Handles:
//   GET  /api/dogs/:dogId          — public dog profile (no auth, no user data)
//   GET  /api/dogs/:dogId/invite   — get or create invite token for dog (auth, owner only)
//   GET  /api/invites/:token       — resolve invite token → public dog profile (public)
//   GET  /api/dogs                 — list user's dogs (auth required)
//   POST /api/dogs                 — create dog (auth required)
//   PATCH /api/dogs/:id            — update dog (auth required)
//   POST /api/dogs/:id/archive     — archive dog (auth required)

import { z } from 'zod'
import type { Auth } from '~/lib/auth'
import { moderateImage, R2_PUBLIC_PREFIX } from '~/lib/upload/api/moderate'
import { computeAchievements } from '~/lib/achievements/compute'

export interface Env {
  BARK_DB: D1Database
  ANTHROPIC_API_KEY?: string
  BARK_PHOTOS: R2Bucket
}

// ─── Zod schemas ────────────────────────────────────────────────────────────

const CreateDogSchema = z.object({
  name: z.string().min(1).max(80),
  breed: z.string().max(80).optional(),
  ageYears: z.number().min(0).max(40).optional(),
  bio: z.string().max(500).optional(),
  favoriteToy: z.string().max(120).optional(),
  favoriteActivity: z.string().max(120).optional(),
  photoUrl: z.string().url().optional(),
  allowRebarks: z.boolean().optional(),
})

// ─── Helper ─────────────────────────────────────────────────────────────────

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

// ─── Handler ────────────────────────────────────────────────────────────────

export async function handleDogsRoute(
  request: Request,
  env: Env,
  auth: Auth,
): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const db = env.BARK_DB

  // ─── Public routes (no auth required) ──────────────────────────────────────

  // GET /api/dogs/:dogId — public dog profile (FR4: no user fields returned)
  const dogIdMatch = path.match(/^\/api\/dogs\/([^/]+)$/)
  if (dogIdMatch && request.method === 'GET') {
    const dogId = dogIdMatch[1]
    const dog = await db
      .prepare(`
        SELECT id, name, breed, age_years, bio, favorite_toy, favorite_activity, photo_url, created_at
        FROM dogs
        WHERE id = ? AND archived = 0
      `)
      .bind(dogId)
      .first()
    if (!dog) return json({ error: 'Not found' }, 404)

    // FR19: trigger achievement compute on profile load (catches sibling-event awards)
    // Best-effort — fire and don't await; never blocks the response
    computeAchievements({ dogId, db }).catch(err => {
      console.error('[fr19] profile-load computeAchievements error', err)
    })

    return json(dog)
  }

  // GET /api/invites/:token — resolve invite token → public dog profile (FR6, public)
  const inviteTokenMatch = path.match(/^\/api\/invites\/([^/]+)$/)
  if (inviteTokenMatch && request.method === 'GET') {
    const token = inviteTokenMatch[1]
    const invite = await db
      .prepare('SELECT owner_dog_id FROM invites WHERE token = ?')
      .bind(token)
      .first<{ owner_dog_id: string }>()
    if (!invite) return json({ error: 'Not found' }, 404)
    const dog = await db
      .prepare(`
        SELECT id, name, breed, age_years, bio, favorite_toy, favorite_activity, photo_url, created_at
        FROM dogs WHERE id = ? AND archived = 0
      `)
      .bind(invite.owner_dog_id)
      .first()
    if (!dog) return json({ error: 'Not found' }, 404)
    return json(dog)
  }

  // ─── Auth-gated routes ──────────────────────────────────────────────────────

  // Authenticate
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) {
    return json({ error: 'Unauthorized' }, 401)
  }

  const userId = session.user.id

  // GET /api/dogs/:dogId/invite — get or create perpetual invite token (FR6, owner only)
  const inviteMatch = path.match(/^\/api\/dogs\/([^/]+)\/invite$/)
  if (inviteMatch && request.method === 'GET') {
    const dogId = inviteMatch[1]
    const dog = await db
      .prepare('SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0')
      .bind(dogId, userId)
      .first()
    if (!dog) return json({ error: 'Not found' }, 404)

    // Get existing token or create one
    let invite = await db
      .prepare('SELECT token FROM invites WHERE owner_dog_id = ? LIMIT 1')
      .bind(dogId)
      .first<{ token: string }>()

    if (!invite) {
      const token = crypto.randomUUID().replace(/-/g, '')
      await db
        .prepare('INSERT INTO invites (token, owner_dog_id, created_at) VALUES (?, ?, ?)')
        .bind(token, dogId, Date.now())
        .run()
      invite = { token }
    }

    return json({ token: invite.token })
  }

  // POST /api/dogs/:dogId/archive
  const archiveMatch = path.match(/^\/api\/dogs\/([^/]+)\/archive$/)
  if (archiveMatch && request.method === 'POST') {
    const dogId = archiveMatch[1]
    const dog = await db
      .prepare('SELECT id FROM dogs WHERE id = ? AND owner_user_id = ?')
      .bind(dogId, userId)
      .first()
    if (!dog) return json({ error: 'Not found' }, 404)
    await db
      .prepare('UPDATE dogs SET archived = 1, updated_at = ? WHERE id = ?')
      .bind(Date.now(), dogId)
      .run()
    return json({ ok: true })
  }

  // PATCH /api/dogs/:dogId
  const patchDogIdMatch = path.match(/^\/api\/dogs\/([^/]+)$/)
  if (patchDogIdMatch && request.method === 'PATCH') {
    const dogId = patchDogIdMatch[1]
    let body: unknown
    try { body = await request.json() } catch { return json({ error: 'Invalid JSON' }, 400) }
    const parsed = CreateDogSchema.partial().safeParse(body)
    if (!parsed.success) return json({ error: parsed.error.flatten() }, 400)

    const existing = await db
      .prepare('SELECT id FROM dogs WHERE id = ? AND owner_user_id = ?')
      .bind(dogId, userId)
      .first()
    if (!existing) return json({ error: 'Not found' }, 404)

    const d = parsed.data

    // Moderate photo if updating photo_url (FR12)
    if (d.photoUrl) {
      if (!env.ANTHROPIC_API_KEY) return json({ error: 'Image moderation unavailable' }, 503)
      const photoKey = d.photoUrl.startsWith(R2_PUBLIC_PREFIX + '/')
        ? d.photoUrl.slice(R2_PUBLIC_PREFIX.length + 1)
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

    const now = Date.now()
    // Only update provided fields; COALESCE keeps existing values for nulls.
    // allow_rebarks is a boolean field — only update when explicitly provided.
    const allowRebarksValue = d.allowRebarks !== undefined ? (d.allowRebarks ? 1 : 0) : null
    await db.prepare(`
      UPDATE dogs SET
        name              = COALESCE(?, name),
        breed             = COALESCE(?, breed),
        age_years         = COALESCE(?, age_years),
        bio               = COALESCE(?, bio),
        favorite_toy      = COALESCE(?, favorite_toy),
        favorite_activity = COALESCE(?, favorite_activity),
        photo_url         = COALESCE(?, photo_url),
        allow_rebarks     = COALESCE(?, allow_rebarks),
        updated_at        = ?
      WHERE id = ?
    `).bind(
      d.name ?? null,
      d.breed ?? null,
      d.ageYears ?? null,
      d.bio ?? null,
      d.favoriteToy ?? null,
      d.favoriteActivity ?? null,
      d.photoUrl ?? null,
      allowRebarksValue,
      now,
      dogId,
    ).run()

    const updated = await db
      .prepare('SELECT * FROM dogs WHERE id = ?')
      .bind(dogId)
      .first()
    return json(updated)
  }

  // GET /api/dogs
  if (request.method === 'GET' && path === '/api/dogs') {
    const result = await db
      .prepare('SELECT * FROM dogs WHERE owner_user_id = ? AND archived = 0 ORDER BY created_at ASC')
      .bind(userId)
      .all()
    return json(result.results)
  }

  // POST /api/dogs
  if (request.method === 'POST' && path === '/api/dogs') {
    let body: unknown
    try { body = await request.json() } catch { return json({ error: 'Invalid JSON' }, 400) }
    const parsed = CreateDogSchema.safeParse(body)
    if (!parsed.success) return json({ error: parsed.error.flatten() }, 400)

    const d = parsed.data

    // Moderate photo if provided (FR12)
    if (d.photoUrl) {
      if (!env.ANTHROPIC_API_KEY) return json({ error: 'Image moderation unavailable' }, 503)
      const photoKey = d.photoUrl.startsWith(R2_PUBLIC_PREFIX + '/')
        ? d.photoUrl.slice(R2_PUBLIC_PREFIX.length + 1)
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

    await db.prepare(`
      INSERT INTO dogs (id, owner_user_id, name, breed, age_years, bio, favorite_toy, favorite_activity, photo_url, archived, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `).bind(
      id,
      userId,
      d.name,
      d.breed ?? null,
      d.ageYears ?? null,
      d.bio ?? null,
      d.favoriteToy ?? null,
      d.favoriteActivity ?? null,
      d.photoUrl ?? null,
      now,
      now,
    ).run()

    const dog = await db.prepare('SELECT * FROM dogs WHERE id = ?').bind(id).first()
    return json(dog, 201)
  }

  return json({ error: 'Method not allowed' }, 405)
}
