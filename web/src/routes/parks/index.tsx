// /parks — Park directory + check-ins (DR5, FR8)
// Public: anyone can browse parks and see active check-ins.
// Parks are now ingested by bark-park-researcher; users cannot add parks from the UI.
// Auth required to check in.

import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Star } from 'lucide-react'
import { PrimaryRouteLayout } from '~/components/layout/PrimaryRouteLayout'
import { LoadingState, EmptyState } from '~/components/ui'
import { ParkListItem } from '~/components/parks/ParkListItem'
import type { Park, Dog } from '~/components/parks/types'

export const Route = createFileRoute('/parks/')({
  head: () => ({ meta: [{ title: 'Parks — barkboard.club' }] }),
  component: ParksPage,
})

// ─── Page ────────────────────────────────────────────────────────────────────

function ParksPage() {
  const { initialUser } = Route.useRouteContext()
  const [parks, setParks] = useState<Park[]>([])
  const [loading, setLoading] = useState(true)
  const [myDogs, setMyDogs] = useState<Dog[]>([])

  // Per-park expanded state
  const [expandedParkId, setExpandedParkId] = useState<string | null>(null)
  const [filterFavorites, setFilterFavorites] = useState(false)

  useEffect(() => {
    // Load parks
    fetch('/api/parks')
      .then(r => r.json() as Promise<Park[]>)
      .then(setParks)
      .catch(() => {})
      .finally(() => setLoading(false))

    // Load my dogs for check-in form if authenticated (no session fetch — context-driven)
    if (initialUser) {
      fetch('/api/dogs')
        .then(r => r.json() as Promise<Dog[]>)
        .then(setMyDogs)
        .catch(() => {})
    }
  }, [initialUser])

  function togglePark(parkId: string) {
    setExpandedParkId(prev => (prev === parkId ? null : parkId))
  }

  const displayedParks = filterFavorites
    ? parks.filter(p => p.is_favorited)
    : parks

  return (
    <PrimaryRouteLayout>
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-display font-extrabold text-[color:var(--color-bark)]">
          Parks
        </h1>
        <p className="text-sm text-[color:var(--color-mud)] mt-1">
          Dog parks near you. Check in your pup, report conditions, see who's there.
        </p>
      </div>

      {/* Favorites filter — only show when authed (is_favorited only populated for auth'd users) */}
      {!!initialUser && (
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setFilterFavorites(false)}
            className={`text-xs font-semibold px-4 py-1.5 rounded-full border transition-colors ${!filterFavorites ? 'bg-[color:var(--color-paw)] text-white border-[color:var(--color-paw)]' : 'border-[color:var(--color-bone)] text-[color:var(--color-mud)] hover:bg-[color:var(--color-bone)]/40'}`}
          >
            All parks
          </button>
          <button
            onClick={() => setFilterFavorites(true)}
            className={`inline-flex items-center gap-1 text-xs font-semibold px-4 py-1.5 rounded-full border transition-colors ${filterFavorites ? 'bg-[color:var(--color-paw)] text-white border-[color:var(--color-paw)]' : 'border-[color:var(--color-bone)] text-[color:var(--color-mud)] hover:bg-[color:var(--color-bone)]/40'}`}
          >
            <Star size={12} className={filterFavorites ? 'fill-white' : ''} />
            Favorites
          </button>
        </div>
      )}

      {/* Park list */}
      {loading ? (
        <LoadingState />
      ) : parks.length === 0 ? (
        <EmptyState
          title="No parks listed yet"
          body="Check back soon — we're still adding parks in your area."
        />
      ) : filterFavorites && displayedParks.length === 0 ? (
        <EmptyState
          icon={<Star size={32} aria-hidden />}
          title="No favorites yet"
          body="Tap the star on any park to save it here."
        />
      ) : (
        <ul className="space-y-3">
          {displayedParks.map(park => (
            <ParkListItem
              key={park.id}
              park={park}
              authed={!!initialUser}
              myDogs={myDogs}
              isExpanded={expandedParkId === park.id}
              onToggle={togglePark}
            />
          ))}
        </ul>
      )}
    </PrimaryRouteLayout>
  )
}
