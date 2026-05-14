// FR12 — Haiku 4.5 image moderation for photo uploads
// Synchronous, fail-closed: Anthropic errors throw (caller returns 503);
// unparseable responses return safe=false (fail-closed).
//
// Cost: ~$0.80/1M input + $4/1M output tokens.
// Rough estimate per check (200–400 input tokens for a small image):
//   ~0.0003–0.0006 USD per check. Logged via console for daily cost auditing.

const MODERATION_PROMPT = `Classify this image for a dog park social app. Respond with ONLY valid JSON — no markdown, no commentary.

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
 */
export async function moderateImage(
  photoUrl: string,
  env: { ANTHROPIC_API_KEY: string },
): Promise<ModerationResult> {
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
            {
              type: 'image',
              source: { type: 'url', url: photoUrl },
            },
            {
              type: 'text',
              text: MODERATION_PROMPT,
            },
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
