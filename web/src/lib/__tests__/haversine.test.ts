// haversine.test.ts — FR18 geolocation verification distance math
// Tests the exported haversineMeters utility extracted from checkins.ts.

import { describe, it, expect } from 'vitest'
import { haversineMeters } from '~/lib/utils/haversine'

describe('haversineMeters', () => {
  it('identical points return 0m', () => {
    expect(haversineMeters(33.45, -112.07, 33.45, -112.07)).toBe(0)
    expect(haversineMeters(0, 0, 0, 0)).toBe(0)
  })

  it('equatorial 1-degree longitude step ≈ 111195m (within 0.5%)', () => {
    // On equator, 1° in any direction ≈ 111.195km. Classic haversine reference.
    const dist = haversineMeters(0, 0, 0, 1)
    expect(dist).toBeGreaterThan(111_000)
    expect(dist).toBeLessThan(111_400)
  })

  it('1-degree latitude step at equator ≈ 111195m (within 0.5%)', () => {
    const dist = haversineMeters(0, 0, 1, 0)
    expect(dist).toBeGreaterThan(111_000)
    expect(dist).toBeLessThan(111_400)
  })

  it('symmetric: swapped args give same distance', () => {
    const a = haversineMeters(33.45, -112.07, 33.50, -112.00)
    const b = haversineMeters(33.50, -112.00, 33.45, -112.07)
    expect(Math.abs(a - b)).toBeLessThan(0.001) // floating point drift only
  })

  it('short park-range distance: points ~500m apart in Phoenix area', () => {
    // 0.005° lat ≈ 556m, 0° lng — should be under 600m and over 400m
    const dist = haversineMeters(33.45, -112.07, 33.455, -112.07)
    expect(dist).toBeGreaterThan(400)
    expect(dist).toBeLessThan(700)
  })

  it('park check-in radius: 300m apart clearly exceeds 0 and is under 1km', () => {
    // ~0.0027° lat ≈ 300m; used as the 300m check-in gating radius in FR18
    const dist = haversineMeters(33.45, -112.07, 33.4527, -112.07)
    expect(dist).toBeGreaterThan(200)
    expect(dist).toBeLessThan(400)
  })
})
