// Server function: generate R2 upload token + final photo URL.
// Wraps the same Worker-proxy-PUT pattern as api/photos.ts but as a
// TanStack Start server fn so the hook can call it without raw fetch.
// (FR11 + DR11 — R2 from day 1)

import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { z } from 'zod'
import { createAuth } from '~/lib/auth'
import type { Env } from '~/worker'
import type { UploadKind } from '../types'
import { KIND_CONFIG } from '../types'

const PresignInput = z.object({
  kind: z.enum(['avatar', 'post', 'report'] as [UploadKind, ...UploadKind[]]),
  contentType: z.string(),
  sizeBytes: z.number().positive(),
})

type PresignData = z.infer<typeof PresignInput>

const PRESIGNED_TTL_MS = 5 * 60 * 1000 // 5 min

export interface PresignResult {
  uploadUrl: string
  photoUrl: string
}

export const presign = createServerFn({ method: 'POST' }).handler(
  async ({ data }: { data: PresignData }): Promise<PresignResult> => {
    const env = globalThis.__env__ as Env | undefined
    if (!env?.BARK_DB) throw new Error('BARK_DB not available')

    // Auth check — upload requires a valid session
    const auth = createAuth(env.BARK_DB, env.BETTER_AUTH_SECRET, env.MANDRILL_API_KEY)
    const request = getRequest()
    const session = await auth.api.getSession({ headers: request.headers })
    if (!session?.user) throw new Error('Unauthorized')

    // Validate kind-specific constraints
    const parsed = PresignInput.safeParse(data)
    if (!parsed.success) throw new Error('Invalid presign input')
    const { kind, contentType, sizeBytes } = parsed.data

    const cfg = KIND_CONFIG[kind]
    if (!cfg.allowedMimes.includes(contentType)) {
      throw new Error(`contentType must be one of: ${cfg.allowedMimes.join(', ')}`)
    }
    if (sizeBytes > cfg.maxSizeBytes) {
      throw new Error(`File too large (max ${cfg.maxSizeBytes / 1024 / 1024}MB for ${kind})`)
    }

    // Generate a unique object key — prefix by kind for R2 organization
    const ext =
      contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg'
    const key = `${kind}s/${session.user.id}/${crypto.randomUUID()}.${ext}`

    // Build an opaque upload token (same base64 scheme as api/photos.ts)
    // Note: no HMAC in MVP — add in P1 security pass
    const tokenPayload = JSON.stringify({
      key,
      contentType,
      expiresAt: Date.now() + PRESIGNED_TTL_MS,
      userId: session.user.id,
    })
    const uploadToken = btoa(tokenPayload)

    // R2_PUBLIC_PREFIX mirrors the value in api/photos.ts
    const R2_PUBLIC_PREFIX = 'https://pub-bark-photos.r2.dev'
    const origin = new URL(request.url).origin
    const uploadUrl = `${origin}/api/photos/upload/${encodeURIComponent(uploadToken)}`
    const photoUrl = `${R2_PUBLIC_PREFIX}/${key}`

    return { uploadUrl, photoUrl }
  },
)
