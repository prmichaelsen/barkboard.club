// Sniff API route handler — FR7 (dog-to-dog friendship edges)
// Handles:
//   POST /api/sniff/:token   — create a sniff edge (auth, requester picks one of their dogs)
//   GET  /api/sniff/:token/status — check if current user already sniffed the invite dog (auth)

import type { Auth } from '~/lib/auth'
import { notifySniffReceived } from '~/lib/notifications/fanout'

export interface Env {
  BARK_DB: D1Database
  MANDRILL_API_KEY?: string
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export async function handleSniffRoute(
  request: Request,
  env: Env,
  auth: Auth,
): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const db = env.BARK_DB

  // Match /api/sniff/:token (optional /status suffix)
  const baseMatch = path.match(/^\/api\/sniff\/([^/]+)(\/status)?$/)
  if (!baseMatch) return json({ error: 'Not found' }, 404)

  const token = baseMatch[1]
  const isStatus = !!baseMatch[2]

  // Resolve invite token → target dog
  const invite = await db
    .prepare('SELECT owner_dog_id FROM invites WHERE token = ?')
    .bind(token)
    .first<{ owner_dog_id: string }>()
  if (!invite) return json({ error: 'Not found' }, 404)

  const targetDogId = invite.owner_dog_id

  // Auth check
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return json({ error: 'Unauthorized' }, 401)
  const userId = session.user.id

  // GET /api/sniff/:token/status — return sniff state for each of user's dogs
  if (request.method === 'GET' && isStatus) {
    const userDogs = await db
      .prepare('SELECT id, name FROM dogs WHERE owner_user_id = ? AND archived = 0')
      .bind(userId)
      .all<{ id: string; name: string }>()

    const dogIds = userDogs.results.map(d => d.id)
    if (dogIds.length === 0) return json({ dogs: [], targetDogId })

    // For each user dog, check if a sniff edge already exists with targetDog
    const placeholders = dogIds.map(() => '?').join(',')
    const edgesA = await db
      .prepare(
        `SELECT dog_a_id, dog_b_id FROM sniffs WHERE dog_a_id IN (${placeholders}) AND dog_b_id = ?`,
      )
      .bind(...dogIds, targetDogId)
      .all<{ dog_a_id: string; dog_b_id: string }>()
    const edgesB = await db
      .prepare(
        `SELECT dog_a_id, dog_b_id FROM sniffs WHERE dog_b_id IN (${placeholders}) AND dog_a_id = ?`,
      )
      .bind(...dogIds, targetDogId)
      .all<{ dog_a_id: string; dog_b_id: string }>()

    const sniffedDogIds = new Set<string>()
    for (const e of [...edgesA.results, ...edgesB.results]) {
      // The user's dog is whichever side isn't targetDogId
      if (e.dog_a_id === targetDogId) sniffedDogIds.add(e.dog_b_id)
      else sniffedDogIds.add(e.dog_a_id)
    }

    const dogs = userDogs.results.map(d => ({
      ...d,
      alreadySniffed: sniffedDogIds.has(d.id),
    }))

    return json({ dogs, targetDogId })
  }

  // POST /api/sniff/:token — create sniff edge
  if (request.method === 'POST' && !isStatus) {
    let body: unknown
    try { body = await request.json() } catch { return json({ error: 'Invalid JSON' }, 400) }
    const { dogId: requesterDogId } = body as { dogId?: string }
    if (!requesterDogId || typeof requesterDogId !== 'string') {
      return json({ error: 'dogId required' }, 400)
    }

    // Verify requester owns the dog — also fetch owner_user_id for owner columns
    const requesterDog = await db
      .prepare('SELECT id, name, owner_user_id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0')
      .bind(requesterDogId, userId)
      .first<{ id: string; name: string; owner_user_id: string }>()
    if (!requesterDog) return json({ error: 'Dog not found' }, 404)

    // Can't sniff yourself
    if (requesterDogId === targetDogId) {
      return json({ error: 'A dog cannot sniff itself' }, 400)
    }

    // Canonical ordering: dog_a_id < dog_b_id (lexicographic)
    const [dogA, dogB] = requesterDogId < targetDogId
      ? [requesterDogId, targetDogId]
      : [targetDogId, requesterDogId]

    // Check for existing edge
    const existing = await db
      .prepare('SELECT status FROM sniffs WHERE dog_a_id = ? AND dog_b_id = ?')
      .bind(dogA, dogB)
      .first<{ status: string }>()

    if (existing) {
      return json({ ok: true, status: existing.status, alreadySniffed: true })
    }

    // Resolve target dog's owner for owner-level columns
    const targetDog = await db
      .prepare('SELECT owner_user_id FROM dogs WHERE id = ?')
      .bind(targetDogId)
      .first<{ owner_user_id: string }>()
    const targetOwnerUserId = targetDog?.owner_user_id ?? null

    // owner_a / owner_b follow dog_a / dog_b slot ordering
    const ownerA = dogA === requesterDogId ? requesterDog.owner_user_id : targetOwnerUserId
    const ownerB = dogB === requesterDogId ? requesterDog.owner_user_id : targetOwnerUserId

    // Create mutual edge (invite-based: sharing the token IS consent)
    // Populate owner columns so social graph queries can resolve owner-level without joins
    const now = Date.now()
    await db
      .prepare(`
        INSERT INTO sniffs (dog_a_id, dog_b_id, status, created_at, owner_a_id, owner_b_id)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .bind(dogA, dogB, 'mutual', now, ownerA, ownerB)
      .run()

    // Increment invite used_count
    await db
      .prepare('UPDATE invites SET used_count = used_count + 1 WHERE token = ?')
      .bind(token)
      .run()

    // Fan-out: notify target dog's owner (fire-and-forget)
    notifySniffReceived(env, { requesterUserId: userId, targetDogId, fromDogId: requesterDogId }).catch(err => {
      console.error('[bark][notifications] notifySniffReceived error', err)
    })

    return json({ ok: true, status: 'mutual', alreadySniffed: false }, 201)
  }

  return json({ error: 'Method not allowed' }, 405)
}
