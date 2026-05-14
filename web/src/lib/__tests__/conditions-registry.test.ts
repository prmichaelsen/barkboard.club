// conditions-registry.test.ts — FR9 TTL + lifecycle logic
// Tests the exported CONDITION_TTL_REGISTRY, getConditionConfig, getFreshWindowMs, getDropWindowMs.
//
// Note: src/lib/api/reports.ts maintains its own internal KIND_REGISTRY that partially diverges
// from this registry (e.g. flooded: 6h drop vs 24h here). That inconsistency is a known issue
// tracked in bark-worker decisions.yaml (slug: registry-divergence-reports-vs-conditions).
// These tests cover the canonical exported registry only.

import { describe, it, expect } from 'vitest'
import {
  CONDITION_TTL_REGISTRY,
  getConditionConfig,
  getFreshWindowMs,
  getDropWindowMs,
} from '~/lib/conditions/registry'

// ─── Structural shape ────────────────────────────────────────────────────────

describe('CONDITION_TTL_REGISTRY', () => {
  it('every entry has kind, fresh_window_hours, and drop_window_hours fields', () => {
    for (const [kind, cfg] of Object.entries(CONDITION_TTL_REGISTRY)) {
      expect(cfg, `${kind} missing fresh_window_hours`).toHaveProperty('fresh_window_hours')
      expect(cfg, `${kind} missing drop_window_hours`).toHaveProperty('drop_window_hours')
    }
  })

  it('structural conditions (no_water, no_fence, broken_gate, broken_equipment) have null windows', () => {
    const structural = ['no_water', 'no_fence', 'broken_gate', 'broken_equipment']
    for (const kind of structural) {
      const cfg = CONDITION_TTL_REGISTRY[kind]
      expect(cfg, `${kind} not found in registry`).toBeDefined()
      expect(cfg!.fresh_window_hours, `${kind}.fresh_window_hours should be null`).toBeNull()
      expect(cfg!.drop_window_hours, `${kind}.drop_window_hours should be null`).toBeNull()
    }
  })

  it('transient conditions have numeric windows', () => {
    const transient = ['aggressive_dog', 'park_ranger', 'high_traffic', 'mud', 'ice', 'excessive_heat']
    for (const kind of transient) {
      const cfg = CONDITION_TTL_REGISTRY[kind]
      expect(cfg, `${kind} not found`).toBeDefined()
      expect(typeof cfg!.fresh_window_hours, `${kind}.fresh_window_hours should be number`).toBe('number')
      expect(typeof cfg!.drop_window_hours, `${kind}.drop_window_hours should be number`).toBe('number')
    }
  })
})

// ─── getConditionConfig ───────────────────────────────────────────────────────

describe('getConditionConfig', () => {
  it('aggressive_dog: 0.5h fresh, 6h drop', () => {
    const cfg = getConditionConfig('aggressive_dog')
    expect(cfg.fresh_window_hours).toBe(0.5)
    expect(cfg.drop_window_hours).toBe(6)
  })

  it('mud: 4h fresh, 48h drop', () => {
    const cfg = getConditionConfig('mud')
    expect(cfg.fresh_window_hours).toBe(4)
    expect(cfg.drop_window_hours).toBe(48)
  })

  it('ice: 2h fresh, 12h drop', () => {
    const cfg = getConditionConfig('ice')
    expect(cfg.fresh_window_hours).toBe(2)
    expect(cfg.drop_window_hours).toBe(12)
  })

  it('no_water: null fresh, null drop (structural)', () => {
    const cfg = getConditionConfig('no_water')
    expect(cfg.fresh_window_hours).toBeNull()
    expect(cfg.drop_window_hours).toBeNull()
  })

  it('broken_gate: null fresh, null drop (structural)', () => {
    const cfg = getConditionConfig('broken_gate')
    expect(cfg.fresh_window_hours).toBeNull()
    expect(cfg.drop_window_hours).toBeNull()
  })

  it('unknown type returns 1h/4h fallback (forward-compat)', () => {
    const cfg = getConditionConfig('unknown_future_kind')
    expect(cfg.fresh_window_hours).toBe(1)
    expect(cfg.drop_window_hours).toBe(4)
  })
})

// ─── getFreshWindowMs ─────────────────────────────────────────────────────────

describe('getFreshWindowMs', () => {
  it('aggressive_dog: 0.5h = 1800000ms', () => {
    expect(getFreshWindowMs('aggressive_dog')).toBe(0.5 * 3600 * 1000)
  })

  it('mud: 4h = 14400000ms', () => {
    expect(getFreshWindowMs('mud')).toBe(4 * 3600 * 1000)
  })

  it('structural (no_water) returns 0 — no freshness decay', () => {
    expect(getFreshWindowMs('no_water')).toBe(0)
  })

  it('structural (broken_equipment) returns 0', () => {
    expect(getFreshWindowMs('broken_equipment')).toBe(0)
  })
})

// ─── getDropWindowMs ──────────────────────────────────────────────────────────

describe('getDropWindowMs', () => {
  it('aggressive_dog: 6h = 21600000ms', () => {
    expect(getDropWindowMs('aggressive_dog')).toBe(6 * 3600 * 1000)
  })

  it('mud: 48h = 172800000ms', () => {
    expect(getDropWindowMs('mud')).toBe(48 * 3600 * 1000)
  })

  it('structural (no_fence) returns 365-day sentinel', () => {
    const yearMs = 365 * 24 * 60 * 60 * 1000
    expect(getDropWindowMs('no_fence')).toBe(yearMs)
  })

  it('structural (broken_gate) returns 365-day sentinel', () => {
    const yearMs = 365 * 24 * 60 * 60 * 1000
    expect(getDropWindowMs('broken_gate')).toBe(yearMs)
  })
})
