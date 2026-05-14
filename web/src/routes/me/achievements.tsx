// /me/achievements — Aggregated achievements across all the user's dogs
// Auth required. Fetches dogs then achievements per dog in parallel.

import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Flame, MapPin, Moon, Sunrise, Zap, Users, Trophy } from 'lucide-react'
import { DogSilhouette } from '~/components/icons'
import { PrimaryRouteLayout } from '~/components/layout/PrimaryRouteLayout'

export const Route = createFileRoute('/me/achievements')({
  head: () => ({ meta: [{ title: 'Achievements — barkboard.club' }] }),
  component: AchievementsPage,
})

// ─── Types ────────────────────────────────────────────────────────────────────

interface DogAward {
  id: string
  dog_id: string
  kind: string
  awarded_at: number
  metadata: string | null
}

interface Dog {
  id: string
  name: string
  breed: string | null
  photo_url: string | null
}

interface DogWithAwards extends Dog {
  awards: DogAward[]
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

// ─── Page ─────────────────────────────────────────────────────────────────────

function AchievementsPage() {
  const [dogs, setDogs] = useState<DogWithAwards[] | null>(null)
  const [authed, setAuthed] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/auth/get-session')
      .then(r => r.json() as Promise<{ user?: unknown } | null>)
      .then(session => {
        if (!session?.user) {
          setAuthed(false)
          setLoading(false)
          return
        }
        setAuthed(true)
        return fetch('/api/dogs')
          .then(r => r.json() as Promise<Dog[]>)
          .then(async myDogs => {
            const withAwards = await Promise.all(
              myDogs.map(async d => {
                const awards = await fetch(`/api/dogs/${d.id}/achievements?limit=100`)
                  .then(r => r.json() as Promise<DogAward[]>)
                  .catch(() => [] as DogAward[])
                return { ...d, awards }
              })
            )
            setDogs(withAwards)
          })
          .catch(() => setDogs([]))
      })
      .catch(() => {
        setAuthed(false)
        setLoading(false)
      })
      .finally(() => setLoading(false))
  }, [])

  const totalAchievements = dogs?.reduce((sum, d) => sum + d.awards.length, 0) ?? 0

  return (
    <PrimaryRouteLayout>
      <h1 className="text-3xl font-display font-extrabold text-[color:var(--color-bark)] mb-6">
        Achievements
      </h1>

      {loading ? (
        <p className="text-sm text-[color:var(--color-mud)] text-center py-12">Loading…</p>
      ) : authed === false ? (
        <div className="text-center py-16 border-2 border-dashed border-[color:var(--color-bone)] rounded-2xl">
          <p className="text-4xl mb-4" aria-hidden>🐾</p>
          <p className="text-sm text-[color:var(--color-mud)] max-w-xs mx-auto mb-4">
            Sign in to see your achievements.
          </p>
          <Link
            to="/signin"
            search={{ redirect: undefined }}
            className="inline-flex px-4 py-2 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            Sign in
          </Link>
        </div>
      ) : !dogs || dogs.length === 0 ? (
        <div className="text-center py-16 border-2 border-dashed border-[color:var(--color-bone)] rounded-2xl">
          <p className="text-4xl mb-4" aria-hidden>🐾</p>
          <p className="text-sm text-[color:var(--color-mud)] max-w-xs mx-auto mb-4">
            Add a dog first to start earning achievements.
          </p>
          <Link
            to="/me/dogs"
            className="inline-flex px-4 py-2 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            Add a dog
          </Link>
        </div>
      ) : totalAchievements === 0 ? (
        <div className="text-center py-16 border-2 border-dashed border-[color:var(--color-bone)] rounded-2xl">
          <p className="text-4xl mb-4" aria-hidden>🐾</p>
          <p className="text-sm text-[color:var(--color-mud)] max-w-xs mx-auto">
            No achievements yet — keep checking in!
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {dogs.map(dog => (
            <section key={dog.id}>
              {/* Dog heading */}
              <Link
                to="/dogs/$dogId"
                params={{ dogId: dog.id }}
                className="flex items-center gap-2 mb-3 group"
              >
                <div className="w-7 h-7 rounded-full bg-[color:var(--color-bone)] overflow-hidden flex items-center justify-center shrink-0">
                  {dog.photo_url
                    ? <img src={dog.photo_url} alt={dog.name} className="w-full h-full object-cover" />
                    : <DogSilhouette size={14} className="text-[color:var(--color-mud)]" />}
                </div>
                <h2 className="text-sm font-semibold text-[color:var(--color-bark)] group-hover:text-[color:var(--color-paw)] transition-colors">
                  {dog.name}
                </h2>
                <span className="text-[10px] text-[color:var(--color-mud)] opacity-60">
                  {dog.awards.length} achievement{dog.awards.length !== 1 ? 's' : ''}
                </span>
              </Link>

              {dog.awards.length === 0 ? (
                <p className="text-xs text-[color:var(--color-mud)] italic pl-9">
                  No achievements yet — keep checking in!
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2 pl-9">
                  {dog.awards.map(award => {
                    const meta = ACHIEVEMENT_META[award.kind] ?? {
                      Icon: Trophy,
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
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </PrimaryRouteLayout>
  )
}
