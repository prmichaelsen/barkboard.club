// ConditionBadge — condition icon + label pill.
// Fresh: full color. Stale: muted gray + staleness timestamp.
// Defines its own CONDITION_META — parks/$parkId.tsx REPORT_META
// can migrate to import from here in a future pass.

import React from 'react'
import { TriangleAlert, Shield, Dog, Droplets, Snowflake, Flame, Waves, Droplet, Ban } from 'lucide-react'
import { clsx } from 'clsx'
import { conditionStalenessLabel } from '~/lib/copy/conditions'

export type ConditionKind =
  | 'aggressive_dog'
  | 'park_ranger'
  | 'high_traffic'
  | 'crowded'
  | 'mud'
  | 'ice'
  | 'excessive_heat'
  | 'flooded'
  | 'no_water'
  | 'no_fence'
  | 'broken_gate'
  | 'broken_equipment'
  | 'closed'

type IconComponent = React.ComponentType<{ size?: number; className?: string }>

const CONDITION_META: Record<ConditionKind, { Icon: IconComponent; label: string; color: string }> = {
  aggressive_dog:   { Icon: TriangleAlert, label: 'Aggressive dog',      color: 'text-amber-600 bg-amber-50 border-amber-200' },
  park_ranger:      { Icon: Shield,        label: 'Park ranger spotted',  color: 'text-blue-700 bg-blue-50 border-blue-200' },
  high_traffic:     { Icon: Dog,           label: 'High traffic',         color: 'text-orange-600 bg-orange-50 border-orange-200' },
  crowded:          { Icon: Dog,           label: 'Crowded',              color: 'text-orange-600 bg-orange-50 border-orange-200' },
  mud:              { Icon: Droplets,      label: 'Muddy',                color: 'text-yellow-700 bg-yellow-50 border-yellow-200' },
  ice:              { Icon: Snowflake,     label: 'Icy',                  color: 'text-sky-600 bg-sky-50 border-sky-200' },
  excessive_heat:   { Icon: Flame,         label: 'Excessive heat',       color: 'text-red-500 bg-red-50 border-red-200' },
  flooded:          { Icon: Waves,         label: 'Flooded',              color: 'text-blue-600 bg-blue-50 border-blue-200' },
  no_water:         { Icon: Droplet,       label: 'No water',             color: 'text-gray-600 bg-gray-50 border-gray-200' },
  no_fence:         { Icon: Ban,           label: 'No fence',             color: 'text-gray-600 bg-gray-50 border-gray-200' },
  broken_gate:      { Icon: TriangleAlert, label: 'Broken gate',          color: 'text-amber-600 bg-amber-50 border-amber-200' },
  broken_equipment: { Icon: TriangleAlert, label: 'Broken equipment',     color: 'text-amber-600 bg-amber-50 border-amber-200' },
  closed:           { Icon: Ban,           label: 'Closed',               color: 'text-red-600 bg-red-50 border-red-200' },
}

const STALE_CLASSES = 'text-gray-500 bg-gray-50 border-gray-200'

export interface ConditionBadgeProps {
  kind: ConditionKind
  /** Unix-ms timestamp of when condition was reported (used to compute staleness label). */
  freshUntil?: number
  isStale: boolean
  className?: string
}

export function ConditionBadge({ kind, freshUntil, isStale, className }: ConditionBadgeProps) {
  const meta = CONDITION_META[kind] ?? { Icon: TriangleAlert, label: kind, color: STALE_CLASSES }
  const { Icon, label, color } = meta

  const hoursAgo = freshUntil != null
    ? Math.floor((Date.now() - freshUntil) / 3_600_000)
    : 0

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border',
        isStale ? STALE_CLASSES : color,
        className,
      )}
    >
      <Icon size={12} aria-hidden />
      {label}
      {isStale && freshUntil != null && (
        <span className="opacity-70 font-normal">{conditionStalenessLabel(hoursAgo)}</span>
      )}
    </span>
  )
}
