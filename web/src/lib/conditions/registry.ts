// Conditions registry — condition type → TTL windows + display metadata
// Authored by bark-content-worker. bark-infra-worker imports getConditionConfig for DB inserts;
// bark-ux-worker imports for staleness display logic.
//
// Decisions recorded in bark-content-worker/state/decisions.yaml:
//   condition-park-ranger-added, conditions-ttl-registry

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ConditionConfig {
  /** Hours a report stays "fresh" (actively reliable). null = structural, no freshness decay. */
  fresh_window_hours: number | null
  /** Hours before a report is auto-hidden from the park view. null = structural, never auto-hide. */
  drop_window_hours: number | null
}

// ─── Registry ─────────────────────────────────────────────────────────────────
// Source of truth for all condition type TTL windows.
// Transient conditions auto-expire; structural conditions have null windows (persist until cleared).
//
// Column semantics:
//   fresh_window_hours — report is "current / reliable" within this window
//   drop_window_hours  — report stops appearing in park view after this window

export const CONDITION_TTL_REGISTRY: Record<string, ConditionConfig> = {
  // ── Safety (sort priority 1–2) ──────────────────────────────────────────────
  aggressive_dog:   { fresh_window_hours: 0.5, drop_window_hours: 6  },

  // ── Authority / official (sort priority 3) ─────────────────────────────────
  park_ranger:      { fresh_window_hours: 1,   drop_window_hours: 4  },

  // ── Traffic / crowd (sort priority 4) ──────────────────────────────────────
  high_traffic:     { fresh_window_hours: 1,   drop_window_hours: 4  },
  crowded:          { fresh_window_hours: 1,   drop_window_hours: 4  }, // legacy alias; prefer high_traffic for new reports

  // ── Weather / environmental (sort priority 5–8) ─────────────────────────────
  mud:              { fresh_window_hours: 4,   drop_window_hours: 48 },
  ice:              { fresh_window_hours: 2,   drop_window_hours: 12 },
  excessive_heat:   { fresh_window_hours: 2,   drop_window_hours: 8  },
  flooded:          { fresh_window_hours: 6,   drop_window_hours: 24 }, // legacy; kept for backward compat

  // ── Structural / persistent (sort priority 9+, null = never auto-hide) ──────
  no_water:         { fresh_window_hours: null, drop_window_hours: null },
  no_fence:         { fresh_window_hours: null, drop_window_hours: null },
  broken_gate:      { fresh_window_hours: null, drop_window_hours: null },
  broken_equipment: { fresh_window_hours: null, drop_window_hours: null },
  closed:           { fresh_window_hours: null, drop_window_hours: null }, // legacy; structural in practice
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const FALLBACK_CONFIG: ConditionConfig = { fresh_window_hours: 1, drop_window_hours: 4 }

/**
 * Returns the TTL config for a condition type.
 * Unknown types get a 1h/4h fallback so the API never breaks on forward-compat slugs.
 */
export function getConditionConfig(type: string): ConditionConfig {
  return CONDITION_TTL_REGISTRY[type] ?? FALLBACK_CONFIG
}

/**
 * Fresh window in milliseconds. Structural conditions (null) return 0 — they don't decay.
 * Use for computing the "stale" threshold in display logic.
 */
export function getFreshWindowMs(type: string): number {
  const { fresh_window_hours } = getConditionConfig(type)
  if (fresh_window_hours === null) return 0
  return fresh_window_hours * 60 * 60 * 1000
}

/**
 * Drop window in milliseconds for computing expires_at at insert time.
 * Structural conditions (null) use a 365-day sentinel — they're cleared manually.
 */
export function getDropWindowMs(type: string): number {
  const { drop_window_hours } = getConditionConfig(type)
  if (drop_window_hours === null) return 365 * 24 * 60 * 60 * 1000
  return drop_window_hours * 60 * 60 * 1000
}
