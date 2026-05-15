// ConditionBadge — condition icon + label pill.
// Fresh: full color. Stale: muted gray + staleness timestamp.
// Metadata lives in conditionMeta.ts (shared with ReportBadge).

import React from 'react'
import { clsx } from 'clsx'
import { conditionStalenessLabel } from '~/lib/copy/conditions'
import { CONDITION_META, CONDITION_META_FALLBACK } from './conditionMeta'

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

const STALE_CLASSES = 'text-gray-500 bg-gray-50 border-gray-200'

export interface ConditionBadgeProps {
  kind: ConditionKind
  /** Unix-ms timestamp of when condition was reported (used to compute staleness label). */
  freshUntil?: number
  isStale: boolean
  className?: string
}

export function ConditionBadge({ kind, freshUntil, isStale, className }: ConditionBadgeProps) {
  const meta = CONDITION_META[kind] ?? { ...CONDITION_META_FALLBACK, label: kind }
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
