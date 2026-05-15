// /parks — Park directory + check-ins (DR5, FR8)
// Public: anyone can browse parks and see active check-ins.
// Parks are now ingested by bark-park-researcher; users cannot add parks from the UI.
// Auth required to check in.

import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { MapPin, Star, Map as MapIcon } from 'lucide-react'
import { PrimaryRouteLayout } from '~/components/layout/PrimaryRouteLayout'
import { LoadingState, EmptyState } from '~/components/ui'
import { ParkListItem } from '~/components/parks/ParkListItem'
import type { Park, Dog } from '~/components/parks/types'
import { getParks, getParksFn } from '~/lib/parks/get-parks.server-fn'
import { getDogs, getDogsFn } from '~/lib/dogs/server-fn'
import type { Dog as ServerDog } from '~/lib/dogs/server-fn'

const ParksMapView = lazy(() => import('~/components/parks/ParksMapView'))

export const Route = createFileRoute('/parks/')({
  head: () => ({ meta: [{ title: 'Parks — barkboard.club' }] }),
  loader: async ({ context }) => {
    const parksP = import.meta.env.SSR ? getParksFn() : getParks()
    let dogsP: Promise<ServerDog[]> = Promise.resolve([])
    if (context.initialUser) {
      dogsP = import.meta.env.SSR
        ? getDogsFn().catch(() => [] as ServerDog[])
        : getDogs().catch(() => [] as ServerDog[])
    }
    const [parks, myDogs] = await Promise.all([parksP, dogsP])
    return { parks, myDogs }
  },
  component: ParksPage,
})

// ─── Haversine distance (miles) ─────────────────────────────────────────────
function haversineDistanceMi(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 3958.8 // Earth radius in miles
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// ─── Tab type ────────────────────────────────────────────────────────────────
type Tab = 'all' | 'favorites' | 'map'

// ─── Page ────────────────────────────────────────────────────────────────────

function ParksPage() {
  const { initialUser } = Route.useRouteContext()
  const navigate = useNavigate()
  const { parks: loaderParks, myDogs: loaderDogs } = Route.useLoaderData()
  const [parks, setParks] = useState<Park[]>(loaderParks as unknown as Park[])
  const [myDogs, setMyDogs] = useState<Dog[]>(loaderDogs as unknown as Dog[])

  // Per-park expanded state
  const [expandedParkId, setExpandedParkId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<Tab>('all')

  // Geolocation
  const [userLat, setUserLat] = useState<number | undefined>(undefined)
  const [userLng, setUserLng] = useState<number | undefined>(undefined)
  const [locationGranted, setLocationGranted] = useState(false)

  // Request geolocation on mount — non-blocking
  useEffect(() => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLat(pos.coords.latitude)
        setUserLng(pos.coords.longitude)
        setLocationGranted(true)
      },
      () => {
        // Permission denied or error — graceful fallback (alphabetical sort)
        setLocationGranted(false)
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    )
  }, [])

  function togglePark(parkId: string) {
    setExpandedParkId(prev => (prev === parkId ? null : parkId))
  }

  // Compute distances + sort
  const parksWithDistance = useMemo(() => {
    if (!locationGranted || userLat == null || userLng == null) {
      return parks.map(p => ({ ...p, distance: undefined as number | undefined }))
    }
    return parks
      .map(p => ({
        ...p,
        distance: (p.lat != null && p.lng != null)
          ? haversineDistanceMi(userLat, userLng, p.lat, p.lng)
          : undefined,
      }))
      .sort((a, b) => {
        // Parks with distance sort first (closest first); parks without distance sort last alphabetically
        if (a.distance != null && b.distance != null) return a.distance - b.distance
        if (a.distance != null) return -1
        if (b.distance != null) return 1
        return a.name.localeCompare(b.name)
      })
  }, [parks, locationGranted, userLat, userLng])

  const displayedParks = activeTab === 'favorites'
    ? parksWithDistance.filter(p => p.is_favorited)
    : parksWithDistance

  const handleMapParkSelect = useCallback((parkId: string) => {
    navigate({ to: '/parks/$parkId', params: { parkId } })
  }, [navigate])

  // ─── Tab button helper ──────────────────────────────────────────────────────
  function TabButton({ tab, label, icon }: { tab: Tab; label: string; icon?: React.ReactNode }) {
    const active = activeTab === tab
    return (
      <button
        onClick={() => setActiveTab(tab)}
        className={`inline-flex items-center gap-1 text-xs font-semibold px-4 py-1.5 rounded-full border transition-colors ${active ? 'bg-[color:var(--color-paw)] text-white border-[color:var(--color-paw)]' : 'border-[color:var(--color-bone)] text-[color:var(--color-mud)] hover:bg-[color:var(--color-bone)]/40'}`}
      >
        {icon}
        {label}
      </button>
    )
  }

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

      {/* Tabs */}
      <div className="flex gap-2 mb-4">
        <TabButton tab="all" label="All parks" />
        {!!initialUser && (
          <TabButton
            tab="favorites"
            label="Favorites"
            icon={<Star size={12} className={activeTab === 'favorites' ? 'fill-white' : ''} />}
          />
        )}
        <TabButton
          tab="map"
          label="Map"
          icon={<MapIcon size={12} />}
        />
      </div>

      {/* Content */}
      {activeTab === 'map' ? (
        <Suspense fallback={<LoadingState />}>
          <ParksMapView
            parks={parks}
            userLat={userLat}
            userLng={userLng}
            onParkSelect={handleMapParkSelect}
          />
        </Suspense>
      ) : parks.length === 0 ? (
        <EmptyState
          title="No parks listed yet"
          body="Check back soon — we're still adding parks in your area."
        />
      ) : activeTab === 'favorites' && displayedParks.length === 0 ? (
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
              distance={park.distance}
            />
          ))}
        </ul>
      )}
    </PrimaryRouteLayout>
  )
}
