// Check-in copy — ETA chip labels, post-action confirmations, heatmap headings
// Authored by bark-content-worker. bark-ux-worker imports from here; don't inline these strings.
// See: decisions.yaml (check-in-action-vocabulary) for the umbrella-term decision record.

// ─── ETA chip labels ─────────────────────────────────────────────────────────
// Short, first-person, designed for compact chip buttons.

export const ETA_CHIP_LABELS: Record<string, string> = {
  here_now: "I'm here",
  in_5min:  'In 5 min',
  in_15min: 'In 15 min',
  in_30min: 'In 30 min',
  in_1hour: 'In an hour',
}

// ─── Post-action confirmation strings ────────────────────────────────────────
// Shown in a toast or inline slot after the user submits a chip.
// Two variants per case: with bark-buddies (notify = true) and without (CTA instead).

/**
 * Confirmation for `here_now` when the user has bark buddies.
 * "At park, buddies notified."
 */
export function confirmHereNow(dogName: string, parkName: string): string {
  return `🐾 ${dogName} is at ${parkName}! Bark buddies notified.`
}

/**
 * Confirmation for `here_now` when the user has no bark buddies yet.
 * Drop the false promise; add a CTA.
 */
export function confirmHereNowNoBuddies(dogName: string, parkName: string): string {
  return `🐾 ${dogName} is at ${parkName}! Add bark buddies so they know when you're here.`
}

/**
 * Confirmation for any on-the-way ETA (in_5min … in_1hour) when the user has bark buddies.
 * "On the way, buddies notified."
 */
export function confirmOnTheWay(dogName: string, parkName: string): string {
  return `🐾 ${dogName} is heading to ${parkName}! Bark buddies notified.`
}

/**
 * Confirmation for on-the-way when the user has no bark buddies yet.
 */
export function confirmOnTheWayNoBuddies(dogName: string, parkName: string): string {
  return `🐾 ${dogName} is heading to ${parkName}! Add bark buddies so they get the heads-up.`
}

// ─── Heatmap section headings ─────────────────────────────────────────────────
// For bark-ux-worker's split heatmap: dogs at the park vs. dogs on the way.

/** Section heading for dogs currently at the park (eta_label = 'here_now'). */
export const HEATMAP_HERE_NOW = 'Pack at park'

/** Section heading for dogs en route (any eta_label except 'here_now'). */
export const HEATMAP_ON_THE_WAY = 'On the way'

// ─── Check-in action label ────────────────────────────────────────────────────
// See decisions.yaml (check-in-action-vocabulary) — originator locks final call.
// Content-worker recommendation: keep "Check in" (see originator inbox).

export const CHECKIN_ACTION_LABEL = 'Check in'
