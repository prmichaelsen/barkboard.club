/**
 * Format a Unix-millisecond timestamp as a human-readable relative time string.
 * e.g. "just now", "4m ago", "2h ago", "3d ago"
 */
export function relativeTime(ts: number): string {
  const diff = Date.now() - ts
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

/**
 * Format a Unix-millisecond timestamp for award/achievement displays.
 * e.g. "today", "yesterday", "4d ago", "Jan 12, 2026"
 */
export function relativeAwardTime(ts: number): string {
  const diff = Date.now() - ts
  const days = Math.floor(diff / 86_400_000)
  if (days === 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 30) return `${days}d ago`
  return new Date(ts).toLocaleDateString()
}
