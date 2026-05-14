// /me/sniffs — Bark buddy (sniff) connections overview
// Lists dogs you follow and dogs following you across all your dogs.
// Shows sign-in prompt if unauthenticated.

import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { DogSilhouette } from '~/components/icons'

export const Route = createFileRoute('/me/sniffs')({
  component: SniffsPage,
})

// ─── Types ────────────────────────────────────────────────────────────────────

interface AsBroadcaster {
  broadcaster_dog_id: string
  audience_dog_id: string
  created_at: number
  audience_muted: number
  audience_dog_name: string
  audience_dog_photo_url: string | null
}

interface AsAudience {
  broadcaster_dog_id: string
  audience_dog_id: string
  created_at: number
  audience_muted: number
  broadcaster_dog_name: string
  broadcaster_dog_photo_url: string | null
}

interface BarkBuddiesResponse {
  as_broadcaster: AsBroadcaster[]
  as_audience: AsAudience[]
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function relativeDate(ts: number): string {
  const diff = Date.now() - ts
  const days = Math.floor(diff / 86_400_000)
  if (days === 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 30) return `${days}d ago`
  return new Date(ts).toLocaleDateString()
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function DogCard({
  dogId,
  dogName,
  photoUrl,
  timestamp,
}: {
  dogId: string
  dogName: string
  photoUrl: string | null
  timestamp: number
}) {
  return (
    <li>
      <Link
        to="/dogs/$dogId"
        params={{ dogId }}
        className="flex items-center gap-3 p-3 rounded-xl bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] hover:border-[color:var(--color-paw)]/40 transition-colors"
      >
        <div className="w-10 h-10 rounded-full bg-[color:var(--color-bone)] border-2 border-white shadow overflow-hidden flex items-center justify-center shrink-0">
          {photoUrl
            ? <img src={photoUrl} alt={dogName} className="w-full h-full object-cover" />
            : <DogSilhouette size={20} className="text-[color:var(--color-mud)]" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[color:var(--color-bark)] truncate">{dogName}</p>
          <p className="text-[10px] text-[color:var(--color-mud)] opacity-60">{relativeDate(timestamp)}</p>
        </div>
      </Link>
    </li>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function SniffsPage() {
  const [data, setData] = useState<BarkBuddiesResponse | null>(null)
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
        return fetch('/api/bark-buddies')
          .then(r => r.json() as Promise<BarkBuddiesResponse>)
          .then(setData)
          .catch(() => setData({ as_broadcaster: [], as_audience: [] }))
      })
      .catch(() => {
        setAuthed(false)
        setLoading(false)
      })
      .finally(() => setLoading(false))
  }, [])

  const isEmpty =
    data &&
    data.as_broadcaster.length === 0 &&
    data.as_audience.length === 0

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
      <h1 className="text-3xl font-display font-extrabold text-[color:var(--color-bark)] mb-6">
        Sniff connections
      </h1>

      {loading ? (
        <p className="text-sm text-[color:var(--color-mud)] text-center py-12">Loading…</p>
      ) : authed === false ? (
        <div className="text-center py-16 border-2 border-dashed border-[color:var(--color-bone)] rounded-2xl">
          <p className="text-4xl mb-4" aria-hidden>🐾</p>
          <p className="text-sm text-[color:var(--color-mud)] max-w-xs mx-auto mb-4">
            Sign in to see your sniff connections.
          </p>
          <Link
            to="/signin"
            search={{ redirect: undefined }}
            className="inline-flex px-4 py-2 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            Sign in
          </Link>
        </div>
      ) : isEmpty ? (
        <div className="text-center py-16 border-2 border-dashed border-[color:var(--color-bone)] rounded-2xl">
          <p className="text-4xl mb-4" aria-hidden>🐾</p>
          <p className="text-sm text-[color:var(--color-mud)] max-w-xs mx-auto">
            No sniff connections yet. Head to a park and sniff a dog!
          </p>
        </div>
      ) : data ? (
        <div className="space-y-8">
          {/* Dogs you follow */}
          <section>
            <h2 className="text-sm font-semibold text-[color:var(--color-mud)] uppercase tracking-wide mb-3">
              Dogs you follow
            </h2>
            {data.as_broadcaster.length === 0 ? (
              <p className="text-xs text-[color:var(--color-mud)] italic">
                You're not following any dogs yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {data.as_broadcaster.map(entry => (
                  <DogCard
                    key={`${entry.broadcaster_dog_id}-${entry.audience_dog_id}`}
                    dogId={entry.audience_dog_id}
                    dogName={entry.audience_dog_name}
                    photoUrl={entry.audience_dog_photo_url}
                    timestamp={entry.created_at}
                  />
                ))}
              </ul>
            )}
          </section>

          {/* Dogs following you */}
          <section>
            <h2 className="text-sm font-semibold text-[color:var(--color-mud)] uppercase tracking-wide mb-3">
              Dogs following you
            </h2>
            {data.as_audience.length === 0 ? (
              <p className="text-xs text-[color:var(--color-mud)] italic">
                No dogs are following you yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {data.as_audience.map(entry => (
                  <DogCard
                    key={`${entry.broadcaster_dog_id}-${entry.audience_dog_id}`}
                    dogId={entry.broadcaster_dog_id}
                    dogName={entry.broadcaster_dog_name}
                    photoUrl={entry.broadcaster_dog_photo_url}
                    timestamp={entry.created_at}
                  />
                ))}
              </ul>
            )}
          </section>
        </div>
      ) : null}
    </div>
  )
}
