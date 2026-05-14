// CheckinHistorySection — dog check-in history list with verified badges (FR18).
// Owner-only: caller is responsible for gating by isOwner.

import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { MapPin } from 'lucide-react'
import { LoadingState } from '~/components/ui'
import { relativeTime } from '~/lib/utils/relativeTime'

interface CheckinHistoryEntry {
  id: string
  park_id: string
  park_name: string
  arrived_at: number
  departed_at: number | null
  eta_label: string
  vibe_note: string | null
  verified_at: number | null
  verified_distance_m: number | null
}

interface CheckinHistorySectionProps {
  dogId: string
}

export function CheckinHistorySection({ dogId }: CheckinHistorySectionProps) {
  const [history, setHistory] = useState<CheckinHistoryEntry[] | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`/api/dogs/${dogId}/checkins`)
      .then(r => r.ok ? r.json() as Promise<CheckinHistoryEntry[]> : Promise.resolve([]))
      .then(setHistory)
      .catch(() => setHistory([]))
      .finally(() => setLoading(false))
  }, [dogId])

  return (
    <div className="mt-6">
      <h2 className="text-base font-display font-bold text-[color:var(--color-bark)] mb-4 flex items-center gap-2">
        <MapPin size={16} /> Check-in history
      </h2>

      {loading ? (
        <LoadingState className="py-4" />
      ) : !history || history.length === 0 ? (
        <div className="text-center py-6 border-2 border-dashed border-[color:var(--color-bone)] rounded-2xl">
          <p className="text-sm text-[color:var(--color-mud)]">No check-ins yet.</p>
        </div>
      ) : (
        <ul className="space-y-1.5">
          {history.map(entry => (
            <li
              key={entry.id}
              className="flex items-center gap-3 px-4 py-2.5 bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-xl"
            >
              <Link
                to="/parks/$parkId"
                params={{ parkId: entry.park_id }}
                className="text-sm font-medium text-[color:var(--color-bark)] hover:text-[color:var(--color-paw)] transition-colors flex-1 min-w-0 truncate"
              >
                {entry.park_name}
              </Link>
              {entry.verified_at && (
                <span
                  title={`Verified within ${Math.round(entry.verified_distance_m ?? 0)}m`}
                  className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-green-700 bg-green-50 border border-green-200 rounded-full px-1.5 py-0.5 shrink-0"
                >
                  ✓
                </span>
              )}
              <span className="text-xs text-[color:var(--color-mud)] shrink-0">
                {relativeTime(entry.arrived_at)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
