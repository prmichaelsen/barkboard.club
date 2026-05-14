// MentionText — renders post text with @mention tokens linked to dog profiles.
// Render-time only: no DB lookup. Each @word links to /dogs/:word (ID or slug).
// Unresolvable mentions simply 404 on the profile page — acceptable for MVP.

import { Link } from '@tanstack/react-router'

// ─── Types ────────────────────────────────────────────────────────────────────

interface MentionTextProps {
  text: string
  className?: string
}

type Token = { type: 'text'; value: string } | { type: 'mention'; handle: string }

// ─── Helpers ──────────────────────────────────────────────────────────────────

function tokenize(text: string): Token[] {
  const tokens: Token[] = []
  // @word = one or more word chars following @; stop at whitespace/punctuation
  const re = /@(\w+)/g
  let last = 0
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) tokens.push({ type: 'text', value: text.slice(last, m.index) })
    tokens.push({ type: 'mention', handle: m[1] })
    last = m.index + m[0].length
  }
  if (last < text.length) tokens.push({ type: 'text', value: text.slice(last) })
  return tokens
}

// ─── Component ────────────────────────────────────────────────────────────────

export function MentionText({ text, className }: MentionTextProps) {
  const tokens = tokenize(text)
  return (
    <span className={className}>
      {tokens.map((token, i) =>
        token.type === 'mention' ? (
          <Link
            key={i}
            to="/dogs/$dogId"
            params={{ dogId: token.handle }}
            className="text-[color:var(--color-paw)] hover:underline"
          >
            @{token.handle}
          </Link>
        ) : (
          <span key={i}>{token.value}</span>
        ),
      )}
    </span>
  )
}
