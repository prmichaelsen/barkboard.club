// /dogs/:dogId/achievements — Full achievement history (FR19)
// Trailing underscore: parents to root, does NOT nest inside $dogId layout.

import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { ArrowLeft, Flame, MapPin, Moon, Sunrise, Zap, Users } from 'lucide-react'
import { LoadingState } from '~/components/ui'

export const Route = createFileRoute('/dogs/$dogId_/achievements')({
  head: () => ({ meta: [{ title: 'Achievements — barkboard.club' }] }),
  component: AchievementsPage,
})

// ─── Types ───────────────────────────────────────────────────────────────────

interface AchievementEntry {
  id: string
  dog_id: string
  kind: string
  awarded_at: number
  metadata: string | null
}

// ─── Achievement metadata ─────────────────────────────────────────────────────

const ACHIEVEMENT_META: Record<string, {
  Icon: React.ComponentType<{ size?: number; className?: string }>
  label: string
  caption: string
}> = {
  barkstreak_3:   { Icon: Flame,   label: '3-day streak',   caption: '3 days in a row at the park' },
  barkstreak_7:   { Icon: Flame,   label: 'Week warrior',   caption: '7 days straight at the park' },
  barkstreak_30:  { Icon: Flame,   label: 'Park obsessed',  caption: '30 days in a row — wow' },
  double_trouble: { Icon: Zap,     label: 'Double trouble', caption: 'Two visits in one day' },
  pawplorer_3:    { Icon: MapPin,  label: 'Pawplorer',      caption: 'Visited 3 different parks' },
  pawplorer_5:    { Icon: MapPin,  label: 'Park hopper',    caption: 'Visited 5 different parks' },
  pawplorer_10:   { Icon: MapPin,  label: 'Explorer dog',   caption: 'Visited 10 different parks' },
  early_bird:     { Icon: Sunrise, label: 'Early bird',     caption: 'First at the park that day' },
  night_howl:     { Icon: Moon,    label: 'Night howl',     caption: 'Checked in after dark' },
  dog_pack_3:     { Icon: Users,   label: 'Pack goals',     caption: '3 sniff friends at the park together' },
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function relativeAwardTime(ts: number): string {
  const diff = Date.now() - ts
  const days = Math.floor(diff / 86_400_000)
  if (days === 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 30) return `${days}d ago`
  return new Date(ts).toLocaleDateString()
}

// ─── Page ────────────────────────────────────────────────────────────────────

function AchievementsPage() {
  const { dogId } = Route.useParams()
  const [awards, setAwards] = useState<AchievementEntry[] | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`/api/dogs/${dogId}/achievements?limit=100`)
      .then(r => r.ok ? (r.json() as Promise<AchievementEntry[]>) : Promise.resolve([]))
      .then(setAwards)
      .catch(() => setAwards([]))
      .finally(() => setLoading(false))
  }, [dogId])

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-12">
      {/* Back link */}
      <Link
        to="/dogs/$dogId"
        params={{ dogId }}
        className="inline-flex items-center gap-1.5 text-sm text-[color:var(--color-mud)] hover:text-[color:var(--color-bark)] mb-6 transition-colors"
      >
        <ArrowLeft size={14} /> back to profile
      </Link>

      <h1 className="text-2xl font-display font-extrabold text-[color:var(--color-bark)] mb-6">
        Achievements
      </h1>

      {loading ? (
        <LoadingState />
      ) : !awards || awards.length === 0 ? (
        <div className="text-center py-16 border-2 border-dashed border-[color:var(--color-bone)] rounded-2xl">
          <p className="text-4xl mb-3" aria-hidden>🐾</p>
          <p className="text-sm text-[color:var(--color-mud)]">
            No achievements yet — keep checking in!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {awards.map(award => {
            const meta = ACHIEVEMENT_META[award.kind] ?? {
              Icon: Zap,
              label: award.kind,
              caption: '',
            }
            const { Icon, label, caption } = meta
            return (
              <div
                key={award.id}
                className="flex items-start gap-2.5 p-3 bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-xl"
              >
                <div className="shrink-0 w-8 h-8 rounded-full bg-[color:var(--color-paw)]/10 flex items-center justify-center">
                  <Icon size={16} className="text-[color:var(--color-paw)]" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[color:var(--color-bark)] truncate">{label}</p>
                  <p className="text-[10px] text-[color:var(--color-mud)] opacity-70 leading-snug">{caption}</p>
                  <p className="text-[10px] text-[color:var(--color-mud)] opacity-50 mt-0.5">{relativeAwardTime(award.awarded_at)}</p>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
