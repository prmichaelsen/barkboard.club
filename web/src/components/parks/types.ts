// Shared types and constants for parks domain components

import React from 'react'
import { Waves, Ban, TriangleAlert, Dog as DogIcon, Droplets, Droplet, Snowflake, Flame, Shield } from 'lucide-react'

// ─── Types ───────────────────────────────────────────────────────────────────

export interface Park {
  id: string
  name: string
  address_text: string
  lat: number | null
  lng: number | null
  notes: string | null
  created_at: number
  active_dog_count: number
  active_report_count: number
  is_favorited?: boolean
}

export interface ParkDog {
  id: string
  name: string
  breed: string | null
  photo_url: string | null
}

/** Alias used by route-level components (same shape as ParkDog). */
export type Dog = ParkDog

export interface ActiveCheckin {
  id: string
  dogId: string
  dogName: string
  dogBreed: string | null
  dogPhotoUrl: string | null
  etaLabel: string
  vibeNote: string | null
  arrivedAt: number
}

export interface Report {
  id: string
  kind: string
  note: string | null
  created_at: number
  expires_at: number
  upvotes: number
  reporter_dog_name: string
}

// ─── Constants ───────────────────────────────────────────────────────────────

export const ETA_LABELS: Record<string, string> = {
  here_now: 'Here now',
  in_5min: 'In 5 min',
  in_15min: 'In 15 min',
  in_30min: 'In 30 min',
  in_1hour: 'In ~1 hour',
}

export const REPORT_KINDS: Record<string, { Icon: React.ComponentType<{ size?: number; className?: string }>; label: string }> = {
  // Safety
  aggressive_dog:   { Icon: TriangleAlert, label: 'Aggressive dog' },
  // Authority / official
  park_ranger:      { Icon: Shield,        label: 'Park ranger spotted' },
  // Traffic / crowd
  high_traffic:     { Icon: DogIcon,       label: 'High traffic' },
  crowded:          { Icon: DogIcon,       label: 'Crowded' },
  // Weather / environmental
  mud:              { Icon: Droplets,      label: 'Muddy' },
  ice:              { Icon: Snowflake,     label: 'Icy' },
  excessive_heat:   { Icon: Flame,         label: 'Excessive heat' },
  flooded:          { Icon: Waves,         label: 'Flooded' },
  // Structural
  no_water:         { Icon: Droplet,       label: 'No water' },
  no_fence:         { Icon: Ban,           label: 'No fence' },
  broken_gate:      { Icon: TriangleAlert, label: 'Broken gate' },
  broken_equipment: { Icon: TriangleAlert, label: 'Broken equipment' },
  closed:           { Icon: Ban,           label: 'Closed' },
}
