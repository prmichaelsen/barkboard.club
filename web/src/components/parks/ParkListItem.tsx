// ParkListItem — individual park card with expandable check-in + reports
// Extracted from routes/parks/index.tsx (behavior-preserving)

import { Link } from '@tanstack/react-router'
import { MapPin } from 'lucide-react'
import type { Park, ParkDog } from './types'
import { CheckinPanel } from './CheckinPanel'
import { ReportsPanel } from './ReportsPanel'

export interface ParkListItemProps {
  park: Park
  authed: boolean
  myDogs: ParkDog[]
  isExpanded: boolean
  onToggle: (parkId: string) => void
  /** Distance from user in miles (undefined = location not available) */
  distance?: number
}

export function ParkListItem({ park, authed, myDogs, isExpanded, onToggle, distance }: ParkListItemProps) {
  return (
    <li
      className="bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-2xl px-5 py-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Link
              to="/parks/$parkId"
              params={{ parkId: park.id }}
              className="font-display font-bold text-[color:var(--color-bark)] hover:text-[color:var(--color-paw)] truncate transition-colors"
            >
              {park.name}
            </Link>
            {park.active_dog_count > 0 && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold bg-[color:var(--color-paw)]/10 text-[color:var(--color-paw)] rounded-full px-2 py-0.5 border border-[color:var(--color-paw)]/20">
                {park.active_dog_count} here now
              </span>
            )}
            {park.active_report_count > 0 && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold bg-amber-50 text-amber-600 rounded-full px-2 py-0.5 border border-amber-200">
                {park.active_report_count} condition{park.active_report_count !== 1 ? 's' : ''}
              </span>
            )}
            {distance != null && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold bg-blue-50 text-blue-600 rounded-full px-2 py-0.5 border border-blue-200">
                {distance < 0.1 ? '< 0.1' : distance.toFixed(1)} mi
              </span>
            )}
          </div>
          <p className="text-xs text-[color:var(--color-mud)] mt-0.5 truncate">
            <MapPin size={12} className="inline mr-1" />{park.address_text}
          </p>
          {park.notes && (
            <p className="text-xs text-[color:var(--color-mud)] mt-1 leading-relaxed opacity-80">
              {park.notes}
            </p>
          )}
        </div>
        <button
          onClick={() => onToggle(park.id)}
          aria-label={isExpanded ? `Close ${park.name}` : `Check in at ${park.name}`}
          aria-expanded={isExpanded}
          className="shrink-0 text-xs font-semibold px-3 py-1.5 rounded-full border border-[color:var(--color-bone)] text-[color:var(--color-bark)] hover:bg-[color:var(--color-cloud)] transition-colors"
        >
          {isExpanded ? 'Close' : 'Check in'}
        </button>
      </div>

      {/* Expandable check-in + reports panels */}
      {isExpanded && (
        <>
          <CheckinPanel
            park={park}
            authed={authed}
            myDogs={myDogs}
          />
          <ReportsPanel
            park={park}
            authed={authed}
            myDogs={myDogs}
          />
        </>
      )}
    </li>
  )
}
