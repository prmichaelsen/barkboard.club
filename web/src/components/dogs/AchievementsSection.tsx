// AchievementsSection — dog achievement badges grid (FR19).
// Visible to all viewers; shows most recent 6 with a "View all" link.

import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Flame, MapPin, Moon, Sunrise, Users, Zap } from 'lucide-react'
import { LoadingState } from '~/components/ui'
import { ACHIEVEMENT_COPY, ACHIEVEMENTS_SECTION_HEADER, ACHIEVEMENTS_EMPTY_STATE } from '~/lib/achievements/copy'
import { relativeAwardTime } from '~/lib/utils/relativeTime'

interface AchievementEntry {
  id: string
  dog_id: string
  kind: string
  awarded_at: number
  metadata: string | null
}

// Icon map — decoupled from copy registry (which carries displayName + flavorText).
// Add new kinds here as compute.ts grows.
const ACHIEVEMENT_ICON: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  barkstreak_3:   Flame,
  barkstreak_7:   Flame,
  barkstreak_30:  Flame,
  double_trouble: Zap,
  pawplorer_3:    MapPin,
  pawplorer_5:    MapPin,
  pawplorer_10:   MapPin,
  pack_leader:    Users,
  early_bird:     Sunrise,
  night_howl:     Moon,
  dog_pack_3:     Users,
}

interface AchievementsSectionProps {
  dogId: string
}

export function AchievementsSection({ dogId }: AchievementsSectionProps) {
  const [awards, setAwards] = useState<AchievementEntry[] | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`/api/dogs/${dogId}/achievements?limit=6`)
      .then(r => r.ok ? (r.json() as Promise<AchievementEntry[]>) : Promise.resolve([]))
      .then(setAwards)
      .catch(() => setAwards([]))
      .finally(() => setLoading(false))
  }, [dogId])

  if (loading) return (
    <div className="mt-8">
      <h2 className="font-display font-bold text-[color:var(--color-bark)] text-lg mb-3">
        {ACHIEVEMENTS_SECTION_HEADER}
      </h2>
      <LoadingState size="sm" />
    </div>
  )

  if (!awards || awards.length === 0) {
    return (
      <div className="mt-8">
        <h2 className="font-display font-bold text-[color:var(--color-bark)] text-lg mb-3">
          {ACHIEVEMENTS_SECTION_HEADER}
        </h2>
        <div className="text-center py-6 border-2 border-dashed border-[color:var(--color-bone)] rounded-2xl">
          <p className="text-sm text-[color:var(--color-mud)]">{ACHIEVEMENTS_EMPTY_STATE}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mt-8">
      <h2 className="font-display font-bold text-[color:var(--color-bark)] text-lg mb-3">
        {ACHIEVEMENTS_SECTION_HEADER}
      </h2>
      <ul role="list" className="grid grid-cols-2 gap-2">
        {awards.map(award => {
          const copy = ACHIEVEMENT_COPY[award.kind]
          const Icon = ACHIEVEMENT_ICON[award.kind] ?? Zap
          const label = copy?.displayName ?? award.kind
          const caption = copy?.flavorText ?? ''
          return (
            <li
              key={award.id}
              aria-label={`${label}${caption ? ': ' + caption : ''}`}
              className="flex items-start gap-2.5 p-3 bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-xl"
            >
              <div
                className="shrink-0 w-8 h-8 rounded-full bg-[color:var(--color-paw)]/10 flex items-center justify-center"
                aria-hidden="true"
              >
                <Icon size={16} className="text-[color:var(--color-paw)]" aria-hidden />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[color:var(--color-bark)] truncate">{label}</p>
                <p className="text-[10px] text-[color:var(--color-mud)] opacity-70 leading-snug">{caption}</p>
                <p className="text-[10px] text-[color:var(--color-mud)] opacity-50 mt-0.5">{relativeAwardTime(award.awarded_at)}</p>
              </div>
            </li>
          )
        })}
      </ul>
      <div className="mt-3 text-center">
        <Link
          to="/dogs/$dogId/achievements"
          params={{ dogId }}
          className="text-xs text-[color:var(--color-paw)] hover:underline"
        >
          View all achievements →
        </Link>
      </div>
    </div>
  )
}
