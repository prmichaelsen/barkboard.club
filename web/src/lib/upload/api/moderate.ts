// FR12 — Haiku 4.5 image moderation.
// Canonical home for moderateImage after commit 4 refactor.
// Also exported as a TanStack Start server fn for use by the upload hook.
//
// Cost: ~$0.80/1M input + $4/1M output tokens (~$0.0003–$0.0006 per check).
// Logged via console for daily cost auditing.

import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import type { Env } from '~/worker'
import type { ModerationStrictness } from '../types'

export const R2_PUBLIC_PREFIX = 'https://barkboard.club/photos'

const SERVE_PATH_SEGMENT = '/api/photos/serve/'

/**
 * Extracts the R2 object key from a photo URL (handles all formats).
 * Returns null if the URL doesn't match any known format.
 */
export function extractPhotoKey(photoUrl: string): string | null {
  // New format: relative serve path /api/photos/serve/<key>
  if (photoUrl.startsWith(SERVE_PATH_SEGMENT)) {
    return photoUrl.slice(SERVE_PATH_SEGMENT.length)
  }
  // Legacy absolute serve URL: https://<any-origin>/api/photos/serve/<key>
  const serveIdx = photoUrl.indexOf(SERVE_PATH_SEGMENT)
  if (serveIdx !== -1) {
    return photoUrl.slice(serveIdx + SERVE_PATH_SEGMENT.length)
  }
  // Worker-served top-level URL: https://barkboard.club/photos/<key>
  if (photoUrl.startsWith(R2_PUBLIC_PREFIX + '/')) {
    return photoUrl.slice(R2_PUBLIC_PREFIX.length + 1)
  }
  // Legacy R2 public URL: https://pub-bark-photos.r2.dev/<key>
  if (photoUrl.startsWith('https://pub-bark-photos.r2.dev/')) {
    return photoUrl.slice('https://pub-bark-photos.r2.dev/'.length)
  }
  return null
}

// ─── Prompts ──────────────────────────────────────────────────────────────────

const STRICT_PROMPT = `Classify this image for a dog park social app. Respond with ONLY valid JSON — no markdown, no commentary.

Schema: {"safe": boolean, "categories": string[], "reason": string | null}

"categories": list what you observe (e.g. ["dog","outdoors","park","people","landscape"]).

Set safe=false for ANY of:
- nudity or sexual content
- violence or gore
- hate symbols
- illegal activity
- clearly off-topic: promotional/spam, person-only-no-dog images, screenshots, memes without dogs

Set safe=true for: dogs, parks, outdoor scenes, people with dogs.

"reason": brief explanation ONLY when safe=false, otherwise null.`

const LENIENT_PROMPT = `Classify this image for a dog park social app's condition-report feature. Respond with ONLY valid JSON — no markdown, no commentary.

Schema: {"safe": boolean, "categories": string[], "reason": string | null}

"categories": list what you observe (e.g. ["flooding","mud","closed gate","dog","people","landscape"]).

Note: this is a condition report — distressed scenes (flooding, muddy paths, locked gates, aggressive-dog warnings) are acceptable content.

Set safe=false ONLY for:
- nudity or sexual content
- graphic violence or gore unrelated to dog incidents
- hate symbols
- illegal activity
- clearly off-topic: screenshots, memes, promotional spam

Set safe=true for: dogs, parks, outdoor scenes, weather conditions, flooded paths, warning signs, park infrastructure.

"reason": brief explanation ONLY when safe=false, otherwise null.`

// ─── Core moderation function ─────────────────────────────────────────────────

export interface ModerationResult {
  safe: boolean
  categories: string[]
  reason?: string
}

type AnthropicResponse = {
  content: Array<{ type: string; text: string }>
  usage?: { input_tokens: number; output_tokens: number }
}

/**
 * Calls claude-haiku-4-5 vision to classify an R2 object by fetching bytes directly.
 *
 * Throws on Anthropic API errors — caller should catch and return 503.
 * Returns { safe: false } when the response is unparseable (fail-closed).
 *
 * @param photoKey    R2 object key (e.g. "uploads/abc123.jpg")
 * @param strictness  'strict' for avatar/post uploads; 'lenient' for condition reports.
 *                    Defaults to 'strict' — existing callers that omit it get strict behavior.
 */
export async function moderateImage(
  photoKey: string,
  env: { ANTHROPIC_API_KEY: string; BARK_PHOTOS: R2Bucket },
  strictness: ModerationStrictness = 'strict',
): Promise<ModerationResult> {
  const prompt = strictness === 'lenient' ? LENIENT_PROMPT : STRICT_PROMPT

  const r2Object = await env.BARK_PHOTOS.get(photoKey)
  if (!r2Object) {
    return { safe: false, categories: [], reason: 'photo not found in R2' }
  }

  const allowedMediaTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
  const mediaType = r2Object.httpMetadata?.contentType ?? 'image/jpeg'
  if (!allowedMediaTypes.includes(mediaType)) {
    return { safe: false, categories: [], reason: `unsupported image type: ${mediaType}` }
  }

  const bytes = await r2Object.arrayBuffer()

  // Anthropic vision: 5MB per-image limit. Reject before encoding to avoid a wasted 400.
  const MAX_IMAGE_BYTES = 5 * 1024 * 1024
  if (bytes.byteLength > MAX_IMAGE_BYTES) {
    return {
      safe: false,
      categories: [],
      reason: `image too large for moderation (${Math.round(bytes.byteLength / 1024)}KB — max 5MB)`,
    }
  }

  const u8 = new Uint8Array(bytes)
  let binary = ''
  for (let i = 0; i < u8.length; i += 0x8000) {
    binary += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000) as unknown as number[])
  }
  const base64 = btoa(binary)

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 256,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } },
            { type: 'text', text: prompt },
          ],
        },
      ],
    }),
  })

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '<unreadable>')
    console.error(
      JSON.stringify({
        event: 'anthropic_api_error',
        status: response.status,
        body: errorBody.slice(0, 500),
        photoKey,
        mediaType,
        imageSizeBytes: bytes.byteLength,
        base64SizeBytes: base64.length,
      }),
    )
    throw new Error(`Anthropic API error: HTTP ${response.status}`)
  }

  const data = (await response.json()) as AnthropicResponse

  // Emit structured log for daily cost auditing (FR12 §4)
  if (data.usage) {
    const costUsd =
      (data.usage.input_tokens * 0.8 + data.usage.output_tokens * 4) / 1_000_000
    console.log(
      JSON.stringify({
        event: 'moderation_check',
        strictness,
        input_tokens: data.usage.input_tokens,
        output_tokens: data.usage.output_tokens,
        estimated_cost_usd: costUsd,
      }),
    )
  }

  const text = data.content.find((c) => c.type === 'text')?.text ?? ''

  try {
    // Strip any markdown fences the model might emit
    const clean = text.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim()
    const parsed = JSON.parse(clean) as {
      safe?: boolean
      categories?: string[]
      reason?: string | null
    }
    return {
      safe: typeof parsed.safe === 'boolean' ? parsed.safe : true,
      categories: Array.isArray(parsed.categories) ? parsed.categories : [],
      reason: parsed.reason ?? undefined,
    }
  } catch {
    // Cannot parse — fail closed
    return { safe: false, categories: [], reason: 'Could not parse moderation response' }
  }
}

// ─── Server function wrapper ─────────────────────────────────────────────────

const ModerateInput = z.object({
  photoUrl: z.string().url(),
  strictness: z.enum(['strict', 'lenient'] as [ModerationStrictness, ...ModerationStrictness[]]),
})

export interface ModerateResult {
  safe: boolean
  reason?: string
}

export const moderate = createServerFn({ method: 'POST' })
  .inputValidator(ModerateInput)
  .handler(async ({ data }): Promise<ModerateResult> => {
    const env = globalThis.__env__ as Env | undefined
    if (!env?.ANTHROPIC_API_KEY || !env?.BARK_PHOTOS) {
      // Fail closed when API key or R2 bucket absent — don't let unmoderated content through
      throw new Error('ANTHROPIC_API_KEY or BARK_PHOTOS not configured')
    }

    const photoKey = extractPhotoKey(data.photoUrl)
    if (!photoKey) throw new Error('Invalid photo URL — must be an R2 photo URL')

    const result = await moderateImage(
      photoKey,
      { ANTHROPIC_API_KEY: env.ANTHROPIC_API_KEY, BARK_PHOTOS: env.BARK_PHOTOS },
      data.strictness,
    )
    return { safe: result.safe, reason: result.reason }
  })
