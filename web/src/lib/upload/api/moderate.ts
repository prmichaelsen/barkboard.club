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
 * Calls claude-haiku-4-5 vision to classify a photo URL.
 *
 * Throws on Anthropic API errors — caller should catch and return 503.
 * Returns { safe: false } when the response is unparseable (fail-closed).
 *
 * @param strictness  'strict' for avatar/post uploads; 'lenient' for condition reports.
 *                    Defaults to 'strict' — existing callers that omit it get strict behavior.
 */
export async function moderateImage(
  photoUrl: string,
  env: { ANTHROPIC_API_KEY: string },
  strictness: ModerationStrictness = 'strict',
): Promise<ModerationResult> {
  const prompt = strictness === 'lenient' ? LENIENT_PROMPT : STRICT_PROMPT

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
            { type: 'image', source: { type: 'url', url: photoUrl } },
            { type: 'text', text: prompt },
          ],
        },
      ],
    }),
  })

  if (!response.ok) {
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

type ModerateData = z.infer<typeof ModerateInput>

export interface ModerateResult {
  safe: boolean
  reason?: string
}

export const moderate = createServerFn({ method: 'POST' }).handler(
  async ({ data }: { data: ModerateData }): Promise<ModerateResult> => {
    const parsed = ModerateInput.safeParse(data)
    if (!parsed.success) throw new Error('Invalid moderate input')

    const env = globalThis.__env__ as Env | undefined
    if (!env?.ANTHROPIC_API_KEY) {
      // Fail closed when API key absent — don't let unmoderated content through
      throw new Error('ANTHROPIC_API_KEY not configured')
    }

    const result = await moderateImage(
      parsed.data.photoUrl,
      { ANTHROPIC_API_KEY: env.ANTHROPIC_API_KEY },
      parsed.data.strictness,
    )
    return { safe: result.safe, reason: result.reason }
  },
)
