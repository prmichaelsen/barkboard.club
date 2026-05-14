// Photos API route handler — FR11 (R2-backed photo upload)
// Handles:
//   GET  /api/photos/*           — serve photo from R2 (worker-proxied, no public bucket needed)
//   POST /api/photos/upload-url  — returns presigned R2 PUT URL + final public URL

import type { Auth } from '~/lib/auth'

export interface Env {
  BARK_DB: D1Database
  BARK_PHOTOS: R2Bucket
}

// ─── Constants ───────────────────────────────────────────────────────────────

const ALLOWED_CONTENT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX_SIZE_BYTES = 10 * 1024 * 1024 // 10 MB
const PRESIGNED_TTL_SECONDS = 5 * 60   // 5 minutes

// ─── Helper ─────────────────────────────────────────────────────────────────

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

// ─── Public photo serve route ────────────────────────────────────────────────

// Public photo serving — no auth required
// Called by worker.ts for GET /photos/*
export async function handlePhotosServeRoute(
  request: Request,
  env: Env,
): Promise<Response> {
  if (request.method !== 'GET') {
    return new Response('Method Not Allowed', { status: 405 })
  }
  const url = new URL(request.url)
  // Strip leading '/photos/'
  const key = url.pathname.replace(/^\/photos\//, '')
  if (!key) return new Response('Not Found', { status: 404 })

  const obj = await env.BARK_PHOTOS.get(key)
  if (!obj) return new Response('Not Found', { status: 404 })

  const contentType = obj.httpMetadata?.contentType ?? 'application/octet-stream'
  return new Response(obj.body, {
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  })
}

// ─── Handler ────────────────────────────────────────────────────────────────

export async function handlePhotosRoute(
  request: Request,
  env: Env,
  auth: Auth,
): Promise<Response> {
  const url = new URL(request.url)
  const path = url.pathname

  // GET /api/photos/serve/:key+ — serve R2 object publicly (FR11)
  const serveMatch = path.match(/^\/api\/photos\/serve\/(.+)$/)
  if (request.method === 'GET' && serveMatch) {
    const key = decodeURIComponent(serveMatch[1])
    const obj = await env.BARK_PHOTOS.get(key)
    if (!obj) return json({ error: 'Not found' }, 404)
    const headers = new Headers()
    headers.set('Content-Type', obj.httpMetadata?.contentType ?? 'image/jpeg')
    headers.set('Cache-Control', 'public, max-age=31536000, immutable')
    return new Response(obj.body, { headers })
  }

  // GET /api/photos/<key> — legacy serve route (keep for backward compat)
  // Must be checked before upload routes to avoid auth gate on public photo serve.
  if (request.method === 'GET' && !path.startsWith('/api/photos/upload')) {
    const photoServeMatch = path.match(/^\/api\/photos\/(.+)$/)
    if (photoServeMatch) {
      const key = photoServeMatch[1]
      const obj = await env.BARK_PHOTOS.get(key)
      if (!obj) return json({ error: 'Not found' }, 404)
      return new Response(obj.body, {
        headers: {
          'Content-Type': obj.httpMetadata?.contentType ?? 'image/jpeg',
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      })
    }
  }

  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return json({ error: 'Unauthorized' }, 401)

  // POST /api/photos/upload-url — generate presigned R2 PUT URL (FR11)
  if (request.method === 'POST' && path === '/api/photos/upload-url') {
    let body: { contentType?: unknown; sizeBytes?: unknown }
    try {
      body = await request.json()
    } catch {
      return json({ error: 'Invalid JSON' }, 400)
    }

    const { contentType, sizeBytes } = body

    if (typeof contentType !== 'string' || !ALLOWED_CONTENT_TYPES.has(contentType)) {
      return json(
        { error: 'contentType must be one of: image/jpeg, image/png, image/webp' },
        400,
      )
    }

    if (typeof sizeBytes !== 'number' || sizeBytes <= 0 || sizeBytes > MAX_SIZE_BYTES) {
      return json({ error: `sizeBytes must be > 0 and ≤ ${MAX_SIZE_BYTES}` }, 400)
    }

    // Generate a unique object key scoped to the user
    const ext = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg'
    const key = `${session.user.id}/${crypto.randomUUID()}.${ext}`

    // R2 presigned URL via createMultipartUpload is not yet generally available
    // on Workers free tier — use the presign method when available, otherwise
    // fall back to a Worker-proxied upload endpoint.
    // Cloudflare R2 supports presigned URLs via the S3-compat API endpoint.
    // Since we're in a Worker, we generate the presigned URL via the R2 binding's
    // createPresignedUrl (if available) or construct it manually.
    //
    // As of 2026, Cloudflare Workers R2 binding does NOT natively emit presigned
    // S3-style URLs from the Workers runtime binding itself — presigned URLs are
    // generated via the S3-compatible API endpoint using AWS SDK or manual HMAC.
    //
    // For MVP we return a signed upload token the client POSTs to our own
    // /api/photos/upload/:key proxy, which then PUTs to R2 from the Worker.
    // This avoids needing an S3-compat signed URL from within the Worker binding.
    //
    // The proxy endpoint is defined below.

    // Encode the key + expiry into a simple HMAC-signed token.
    // The client sends the opaque uploadUrl back to /api/photos/upload/:token,
    // and the Worker proxies the PUT to R2.
    const expiresAt = Date.now() + PRESIGNED_TTL_SECONDS * 1000
    const tokenPayload = JSON.stringify({ key, contentType, expiresAt, userId: session.user.id })
    // Base64-encode for a URL-safe opaque token (no HMAC in MVP — add in P1 security pass)
    const uploadToken = btoa(tokenPayload)
    const uploadUrl = `${url.origin}/api/photos/upload/${encodeURIComponent(uploadToken)}`
    const photoUrl = `/api/photos/serve/${key}`

    return json({ uploadUrl, photoUrl })
  }

  // PUT /api/photos/upload/:token — proxy upload to R2 (FR11)
  const uploadMatch = path.match(/^\/api\/photos\/upload\/([^/]+)$/)
  if (request.method === 'PUT' && uploadMatch) {
    const token = decodeURIComponent(uploadMatch[1])

    let payload: { key?: string; contentType?: string; expiresAt?: number; userId?: string }
    try {
      payload = JSON.parse(atob(token))
    } catch {
      return json({ error: 'Invalid upload token' }, 400)
    }

    if (!payload.key || !payload.contentType || !payload.expiresAt || !payload.userId) {
      return json({ error: 'Malformed upload token' }, 400)
    }

    if (Date.now() > payload.expiresAt) {
      return json({ error: 'Upload token expired' }, 400)
    }

    if (payload.userId !== session.user.id) {
      return json({ error: 'Token does not belong to you' }, 403)
    }

    const body = request.body
    if (!body) return json({ error: 'No body' }, 400)

    // Stream directly to R2
    await env.BARK_PHOTOS.put(payload.key, body, {
      httpMetadata: { contentType: payload.contentType },
    })

    return json({ ok: true, key: payload.key })
  }

  return json({ error: 'Not found' }, 404)
}
