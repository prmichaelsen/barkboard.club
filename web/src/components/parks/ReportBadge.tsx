// ReportBadge — active condition report card with upvote / clear actions.
// Stateful: manages local confirmed-flash for upvote and clear buttons.

import { useState } from 'react'
import type { ComponentType } from 'react'
import { Waves, Ban, TriangleAlert, Dog, Shield, Droplets, Snowflake, Flame, Droplet, ThumbsUp, X } from 'lucide-react'
import {
  CONDITION_STALE_CHIP,
  CONDITION_CLEAR_LABEL,
  CONDITION_STILL_HERE_LABEL,
  CONDITION_STILL_HERE_CONFIRMED,
  CONDITION_CLEARED_CONFIRMED,
  conditionStalenessLabel,
} from '~/lib/copy/conditions'

export interface Report {
  id: string
  kind: string
  note: string | null
  expires_at: number | null   // null = structural condition (never auto-expires)
  is_fresh: boolean           // API-computed: within fresh_window_hours
  upvotes: number
  clear_votes: number
  cleared_by: string | null
  reporter_dog_name: string
  created_at: number
}

type IconComponent = ComponentType<{ size?: number; className?: string }>

const REPORT_META: Record<string, { Icon: IconComponent; label: string; color: string }> = {
  // ── Safety ───────────────────────────────────────────────────────────────────
  aggressive_dog:   { Icon: TriangleAlert, label: 'Aggressive dog',      color: 'text-amber-600 bg-amber-50 border-amber-200' },
  // ── Authority ────────────────────────────────────────────────────────────────
  park_ranger:      { Icon: Shield,        label: 'Park ranger spotted',  color: 'text-blue-700 bg-blue-50 border-blue-200' },
  // ── Traffic / crowd ───────────────────────────────────────────────────────────
  high_traffic:     { Icon: Dog,           label: 'High traffic',         color: 'text-orange-600 bg-orange-50 border-orange-200' },
  crowded:          { Icon: Dog,           label: 'Crowded',              color: 'text-orange-600 bg-orange-50 border-orange-200' },
  // ── Weather / environmental ───────────────────────────────────────────────────
  mud:              { Icon: Droplets,      label: 'Muddy',                color: 'text-yellow-700 bg-yellow-50 border-yellow-200' },
  ice:              { Icon: Snowflake,     label: 'Icy',                  color: 'text-sky-600 bg-sky-50 border-sky-200' },
  excessive_heat:   { Icon: Flame,         label: 'Excessive heat',       color: 'text-red-500 bg-red-50 border-red-200' },
  flooded:          { Icon: Waves,         label: 'Flooded',              color: 'text-blue-600 bg-blue-50 border-blue-200' },
  // ── Structural ────────────────────────────────────────────────────────────────
  no_water:         { Icon: Droplet,       label: 'No water',             color: 'text-gray-600 bg-gray-50 border-gray-200' },
  no_fence:         { Icon: Ban,           label: 'No fence',             color: 'text-gray-600 bg-gray-50 border-gray-200' },
  broken_gate:      { Icon: TriangleAlert, label: 'Broken gate',          color: 'text-amber-600 bg-amber-50 border-amber-200' },
  broken_equipment: { Icon: TriangleAlert, label: 'Broken equipment',     color: 'text-amber-600 bg-amber-50 border-amber-200' },
  closed:           { Icon: Ban,           label: 'Closed',               color: 'text-red-600 bg-red-50 border-red-200' },
}

interface ReportBadgeProps {
  report: Report
  onUpvote?: (reportId: string) => void
  upvoting?: string | null
  onClear?: (reportId: string) => void
  clearing?: string | null
}

export function ReportBadge({ report, onUpvote, upvoting, onClear, clearing }: ReportBadgeProps) {
  const [upvoteConfirmed, setUpvoteConfirmed] = useState(false)
  const [clearConfirmed, setClearConfirmed] = useState(false)

  const meta = REPORT_META[report.kind] ?? {
    Icon: TriangleAlert,
    label: report.kind,
    color: 'text-gray-600 bg-gray-50 border-gray-200',
  }
  const { Icon, label, color } = meta
  const isStale = !report.is_fresh && report.expires_at !== null
  const hoursAgo = Math.floor((Date.now() - report.created_at) / 3_600_000)
  const stalenessLabel = conditionStalenessLabel(hoursAgo)

  return (
    <div className={`flex items-start gap-3 px-4 py-3 rounded-xl border ${color}${isStale ? ' opacity-60' : ''}`}>
      <Icon size={18} className="shrink-0 mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{label}</p>
        {report.note && (
          <p className="text-xs mt-0.5 opacity-80">{report.note}</p>
        )}
        {isStale && (
          <span className="inline-block text-[10px] font-medium bg-[color:var(--color-bone)] text-[color:var(--color-mud)] px-1.5 py-0.5 rounded mt-0.5">
            {CONDITION_STALE_CHIP}
          </span>
        )}
        <div className="flex items-center gap-2 mt-1 flex-wrap">
          <p className="text-xs opacity-60">
            {report.reporter_dog_name}{report.expires_at !== null ? ` · ${stalenessLabel}` : ''}
          </p>
          {onUpvote && (
            <button
              onClick={() => {
                onUpvote(report.id)
                setUpvoteConfirmed(true)
                setTimeout(() => setUpvoteConfirmed(false), 2000)
              }}
              disabled={upvoting === report.id}
              className="inline-flex items-center gap-1 text-[10px] font-semibold opacity-70 hover:opacity-100 transition-opacity disabled:opacity-30"
            >
              <ThumbsUp size={10} />
              {upvoteConfirmed ? CONDITION_STILL_HERE_CONFIRMED : CONDITION_STILL_HERE_LABEL}
            </button>
          )}
          {!onUpvote && report.upvotes > 0 && (
            <p className="text-xs opacity-60 inline-flex items-center gap-1">
              <ThumbsUp size={10} /> {report.upvotes}
            </p>
          )}
          {onClear && (
            <button
              onClick={() => {
                onClear(report.id)
                setClearConfirmed(true)
                setTimeout(() => setClearConfirmed(false), 2000)
              }}
              disabled={clearing === report.id}
              className="inline-flex items-center gap-1 text-[10px] font-semibold opacity-70 hover:opacity-100 transition-opacity disabled:opacity-30"
            >
              <X size={10} />
              {clearConfirmed ? CONDITION_CLEARED_CONFIRMED : CONDITION_CLEAR_LABEL}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
