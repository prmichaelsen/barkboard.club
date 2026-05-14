// Checkins API route handler — FR8 (per-dog check-ins, park heatmap) + FR18 (verified visits)
// Handles:
//   POST /api/checkins                    — multi-dog check-in (with optional geolocation verification)
//   POST /api/checkins/:id/depart         — mark departure
//   PATCH /api/checkins/:id/arrive        — update eta to here_now + timestamp
//   GET  /api/parks/:parkId/checkins      — active checkins at a park (public)
//   GET  /api/dogs/:dogId/checkins        — check-in history for a dog (owner-gated, w/ verified badge)

import { z } from 'zod'
import type { Auth } from '~/lib/auth'
import { computeAchievements } from '~/lib/achievements/compute'
import { extractExifGpsFromUrl } from '~/lib/upload/api/extract-exif'
import { notifyBuddyCheckin } from '~/lib/notifications/fanout'

export interface Env {
  BARK_DB: D1Database
  MANDRILL_API_KEY?: string
}

// ─── Schemas ────────────────────────────────────────────────────────────────

const CheckinInput = z.object({
  parkId: z.string().min(1),
  dogIds: z.array(z.string().min(1)).min(1).max(20),
  etaLabel: z.enum(['here_now', 'in_5min', 'in_15min', 'in_30min', 'in_1hour']),
  vibeNote: z.string().max(140).optional(),
  // FR18: optional reported coordinates for geolocation verification
  reportedLat: z.number().min(-90).max(90).optional(),
  reportedLng: z.number().min(-180).max(180).optional(),
  // FR18: optional uploaded photo URL for EXIF GPS verification (preferred over geolocation)
  photoUrl: z.string().url().optional(),
})

// ─── Haversine distance (meters) ─────────────────────────────────────────────

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000 // Earth radius in metres
  const φ1 = (lat1 * Math.PI) / 180
  const φ2 = (lat2 * Math.PI) / 180
  const Δφ = ((lat2 - lat1) * Math.PI) / 180
  const Δλ = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2)
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// ─── Helper ─────────────────────────────────────────────────────────────────

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

// ─── Handler ────────────────────────────────────────────────────────────────

export async function handleCheckinsRoute(
  request: Request,
  env: Env,
  auth: Auth,
): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname
  const db = env.BARK_DB

  // GET /api/parks/:parkId/checkins — public, active checkins at a park
  const parkCheckinsMatch = path.match(/^\/api\/parks\/([^/]+)\/checkins$/)
  if (parkCheckinsMatch && request.method === 'GET') {
    const parkId = parkCheckinsMatch[1]
    const cutoff = Date.now() - 2 * 60 * 60 * 1000

    const result = await db
      .prepare(
        `SELECT c.id, c.dog_id, d.name as dog_name, d.breed as dog_breed, d.photo_url as dog_photo_url,
                c.eta_label, c.vibe_note, c.arrived_at
         FROM checkins c
         JOIN dogs d ON d.id = c.dog_id
         WHERE c.park_id = ?
           AND c.departed_at IS NULL
           AND c.arrived_at > ?
         ORDER BY c.arrived_at ASC`,
      )
      .bind(parkId, cutoff)
      .all<{
        id: string
        dog_id: string
        dog_name: string
        dog_breed: string | null
        dog_photo_url: string | null
        eta_label: string
        vibe_note: string | null
        arrived_at: number
      }>()

    const checkins = result.results.map(r => ({
      id: r.id,
      dogId: r.dog_id,
      dogName: r.dog_name,
      dogBreed: r.dog_breed,
      dogPhotoUrl: r.dog_photo_url,
      etaLabel: r.eta_label,
      vibeNote: r.vibe_note,
      arrivedAt: r.arrived_at,
    }))

    return json(checkins)
  }

  // Auth-gated routes below
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return json({ error: 'Unauthorized' }, 401)
  const userId = session.user.id

  // POST /api/checkins — multi-dog check-in (FR8)
  if (request.method === 'POST' && path === '/api/checkins') {
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return json({ error: 'Invalid JSON' }, 400)
    }
    const parsed = CheckinInput.safeParse(body)
    if (!parsed.success) return json({ error: parsed.error.flatten() }, 400)

    const { parkId, dogIds, etaLabel, vibeNote, reportedLat, reportedLng, photoUrl } = parsed.data

    // Verify all dogIds belong to the session user
    const placeholders = dogIds.map(() => '?').join(',')
    const owned = await db
      .prepare(
        `SELECT id, name FROM dogs WHERE id IN (${placeholders}) AND owner_user_id = ? AND archived = 0`,
      )
      .bind(...dogIds, userId)
      .all<{ id: string; name: string }>()

    if (owned.results.length !== dogIds.length) {
      return json({ error: 'One or more dogs not owned by you or do not exist' }, 403)
    }

    // Verify park exists; grab lat/lng for FR18 haversine check
    const park = await db
      .prepare('SELECT id, name, lat, lng FROM parks WHERE id = ?')
      .bind(parkId)
      .first<{ id: string; name: string | null; lat: number | null; lng: number | null }>()
    if (!park) return json({ error: 'Park not found' }, 404)

    // ── FR18: compute verification stamp ────────────────────────────────────
    // Priority: EXIF GPS (harder to spoof) > browser geolocation > unverified
    let verifiedAt: number | null = null
    let verificationSource: string | null = null
    let verifiedDistanceM: number | null = null

    if (park.lat != null && park.lng != null) {
      // Try EXIF path first (if a photo was uploaded with the check-in)
      if (photoUrl) {
        const exifGps = await extractExifGpsFromUrl(photoUrl)
        if (exifGps != null) {
          const distM = haversineMeters(exifGps.lat, exifGps.lng, park.lat, park.lng)
          if (distM <= 200) {
            verifiedAt = Date.now()
            verificationSource = 'exif'
            verifiedDistanceM = Math.round(distM * 10) / 10
          } else {
            console.log(
              `[fr18] exif-verify miss park=${parkId} distance=${Math.round(distM)}m threshold=200m`,
            )
          }
        }
        // If EXIF GPS absent (null), fall through to geolocation path below
      }

      // Geolocation path — only used when EXIF didn't verify
      if (verifiedAt == null && reportedLat != null && reportedLng != null) {
        const distM = haversineMeters(reportedLat, reportedLng, park.lat, park.lng)
        if (distM <= 200) {
          verifiedAt = Date.now()
          verificationSource = 'geolocation'
          verifiedDistanceM = Math.round(distM * 10) / 10
        } else {
          // Log the miss for debugging — no raw coords stored
          console.log(
            `[fr18] geo-verify miss park=${parkId} distance=${Math.round(distM)}m threshold=200m`,
          )
        }
      }
    }

    const now = Date.now()
    const createdCheckins: unknown[] = []

    // Insert one checkin row per dog (all same arrived_at for a group visit)
    for (const dogId of dogIds) {
      const id = crypto.randomUUID()
      await db
        .prepare(
          `INSERT INTO checkins
             (id, dog_id, park_id, arrived_at, eta_label, vibe_note, created_at,
              verified_at, verification_source, verified_distance_m)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          id, dogId, parkId, now, etaLabel, vibeNote ?? null, now,
          verifiedAt, verificationSource, verifiedDistanceM,
        )
        .run()

      const row = await db.prepare('SELECT * FROM checkins WHERE id = ?').bind(id).first()
      createdCheckins.push(row)

      // FR19: trigger achievement compute on every verified check-in
      if (verifiedAt != null) {
        computeAchievements({ dogId, triggerCheckinId: id, db }).catch(err => {
          console.error('[fr19] computeAchievements error', err)
        })
      }

      // Fan-out: notify bark-buddy subscribers (fire-and-forget)
      const dog = owned.results.find(d => d.id === dogId)
      notifyBuddyCheckin(env, {
        checkerUserId: userId,
        dogId,
        dogName: dog?.name ?? '',
        checkinId: id,
        parkId,
        parkName: park.name ?? '',
      }).catch(err => {
        console.error('[bark][notifications] notifyBuddyCheckin error', err)
      })
    }

    return json(createdCheckins, 201)
  }

  // POST /api/checkins/:id/depart — mark departure (FR8)
  const departMatch = path.match(/^\/api\/checkins\/([^/]+)\/depart$/)
  if (request.method === 'POST' && departMatch) {
    const checkinId = departMatch[1]

    // Verify the checkin belongs to a dog owned by the session user
    const checkin = await db
      .prepare(
        `SELECT c.id, c.dog_id FROM checkins c
         JOIN dogs d ON c.dog_id = d.id
         WHERE c.id = ? AND d.owner_user_id = ?`,
      )
      .bind(checkinId, userId)
      .first<{ id: string; dog_id: string }>()

    if (!checkin) return json({ error: 'Checkin not found or not yours' }, 404)

    await db
      .prepare('UPDATE checkins SET departed_at = ? WHERE id = ?')
      .bind(Date.now(), checkinId)
      .run()

    return json({ ok: true })
  }

  // PATCH /api/checkins/:id/arrive — update eta to here_now + refresh arrived_at (FR8)
  const arriveMatch = path.match(/^\/api\/checkins\/([^/]+)\/arrive$/)
  if (request.method === 'PATCH' && arriveMatch) {
    const checkinId = arriveMatch[1]

    const checkin = await db
      .prepare(
        `SELECT c.id FROM checkins c
         JOIN dogs d ON c.dog_id = d.id
         WHERE c.id = ? AND d.owner_user_id = ? AND c.departed_at IS NULL`,
      )
      .bind(checkinId, userId)
      .first<{ id: string }>()

    if (!checkin) return json({ error: 'Checkin not found, not yours, or already departed' }, 404)

    const now = Date.now()
    await db
      .prepare(`UPDATE checkins SET eta_label = 'here_now', arrived_at = ? WHERE id = ?`)
      .bind(now, checkinId)
      .run()

    const updated = await db.prepare('SELECT * FROM checkins WHERE id = ?').bind(checkinId).first()
    return json(updated)
  }

  // GET /api/dogs/:dogId/checkins — check-in history for a dog (owner only, FR18 UI)
  const dogCheckinsMatch = path.match(/^\/api\/dogs\/([^/]+)\/checkins$/)
  if (dogCheckinsMatch && request.method === 'GET') {
    const dogId = dogCheckinsMatch[1]

    // Verify the dog belongs to the session user
    const dog = await db
      .prepare('SELECT id FROM dogs WHERE id = ? AND owner_user_id = ? AND archived = 0')
      .bind(dogId, userId)
      .first<{ id: string }>()

    if (!dog) return json({ error: 'Dog not found or not yours' }, 404)

    const rows = await db
      .prepare(
        `SELECT c.id, c.park_id, p.name as park_name,
                c.arrived_at, c.departed_at, c.eta_label, c.vibe_note,
                c.verified_at, c.verification_source, c.verified_distance_m
         FROM checkins c
         JOIN parks p ON p.id = c.park_id
         WHERE c.dog_id = ?
         ORDER BY c.arrived_at DESC
         LIMIT 30`,
      )
      .bind(dogId)
      .all<{
        id: string
        park_id: string
        park_name: string
        arrived_at: number
        departed_at: number | null
        eta_label: string
        vibe_note: string | null
        verified_at: number | null
        verification_source: string | null
        verified_distance_m: number | null
      }>()

    return json(rows.results)
  }

  return json({ error: 'Not found' }, 404)
}
