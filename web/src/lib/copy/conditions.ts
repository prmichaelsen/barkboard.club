// Conditions copy — clear affordance, staleness labels, community-clear UX strings
// Authored by bark-content-worker.
// Decisions recorded in bark-content-worker/state/decisions.yaml: conditions-clear-copy
//
// Usage: imported by bark-ux-worker when wiring the clear/still-here affordance on report badges.

// ─── Still-here / clear affordance ───────────────────────────────────────────
// Appears as a small action on each active condition badge.

/** Primary affordance: user taps to confirm a condition is still present. */
export const CONDITION_STILL_HERE_LABEL = 'Still here?'

/** Confirmation shown after the user taps "Still here?" (upvote / corroborate). */
export const CONDITION_STILL_HERE_CONFIRMED = 'Thanks — noted'

/** Label for the clear / dismiss action on an active condition badge. */
export const CONDITION_CLEAR_LABEL = 'No longer here'

/** Confirmation shown after the user marks a condition as cleared. */
export const CONDITION_CLEARED_CONFIRMED = 'Cleared — thanks'

// ─── Staleness labels ─────────────────────────────────────────────────────────
// Shown when a condition is past its fresh_window but before its drop_window
// (i.e., still visible but might be outdated).

/**
 * Staleness chip label. Compact; fits inside a condition badge.
 * @param hoursAgo — how many hours ago the condition was reported (floored)
 */
export function conditionStalenessLabel(hoursAgo: number): string {
  if (hoursAgo < 1) return 'reported <1h ago'
  return `reported ${hoursAgo}h ago`
}

/** Alternative one-word chip for stale conditions where space is very tight. */
export const CONDITION_STALE_CHIP = 'May be outdated'
