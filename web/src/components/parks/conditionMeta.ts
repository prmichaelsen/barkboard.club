// conditionMeta — canonical condition kind → { Icon, label, color } mapping.
// Single source of truth: ConditionBadge and ReportBadge both import from here.

import type { ComponentType } from 'react'
import {
  Waves, Ban, TriangleAlert, Dog, Shield, Droplets, Snowflake, Flame, Droplet,
} from 'lucide-react'

type IconComponent = ComponentType<{ size?: number; className?: string }>

export interface ConditionMeta {
  Icon: IconComponent
  label: string
  color: string
}

export const CONDITION_META: Record<string, ConditionMeta> = {
  // ── Safety ─────────────────────────────────────────────────────────────────
  aggressive_dog:   { Icon: TriangleAlert, label: 'Aggressive dog',      color: 'text-amber-600 bg-amber-50 border-amber-200' },
  // ── Authority ──────────────────────────────────────────────────────────────
  park_ranger:      { Icon: Shield,        label: 'Park ranger spotted',  color: 'text-blue-700 bg-blue-50 border-blue-200' },
  // ── Traffic / crowd ────────────────────────────────────────────────────────
  high_traffic:     { Icon: Dog,           label: 'High traffic',         color: 'text-orange-600 bg-orange-50 border-orange-200' },
  crowded:          { Icon: Dog,           label: 'Crowded',              color: 'text-orange-600 bg-orange-50 border-orange-200' },
  // ── Weather / environmental ────────────────────────────────────────────────
  mud:              { Icon: Droplets,      label: 'Muddy',                color: 'text-yellow-700 bg-yellow-50 border-yellow-200' },
  ice:              { Icon: Snowflake,     label: 'Icy',                  color: 'text-sky-600 bg-sky-50 border-sky-200' },
  excessive_heat:   { Icon: Flame,         label: 'Excessive heat',       color: 'text-red-500 bg-red-50 border-red-200' },
  flooded:          { Icon: Waves,         label: 'Flooded',              color: 'text-blue-600 bg-blue-50 border-blue-200' },
  // ── Structural ─────────────────────────────────────────────────────────────
  no_water:         { Icon: Droplet,       label: 'No water',             color: 'text-gray-600 bg-gray-50 border-gray-200' },
  no_fence:         { Icon: Ban,           label: 'No fence',             color: 'text-gray-600 bg-gray-50 border-gray-200' },
  broken_gate:      { Icon: TriangleAlert, label: 'Broken gate',          color: 'text-amber-600 bg-amber-50 border-amber-200' },
  broken_equipment: { Icon: TriangleAlert, label: 'Broken equipment',     color: 'text-amber-600 bg-amber-50 border-amber-200' },
  closed:           { Icon: Ban,           label: 'Closed',               color: 'text-red-600 bg-red-50 border-red-200' },
}

export const CONDITION_META_FALLBACK: ConditionMeta = {
  Icon: TriangleAlert,
  label: 'Condition',
  color: 'text-gray-600 bg-gray-50 border-gray-200',
}
