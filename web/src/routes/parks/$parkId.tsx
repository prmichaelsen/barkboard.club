// /parks/:parkId — Park detail: heatmap + condition reports + recent feed (DR5, DR8, DR9, DR14)
// Public: heatmap + reports visible to all. Recent feed + reporting requires auth (friends-only, FR4).

import { createFileRoute, Link } from '@tanstack/react-router'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { MapPin, ArrowLeft, Star } from 'lucide-react'
import { HEATMAP_HERE_NOW, HEATMAP_ON_THE_WAY, ETA_CHIP_LABELS } from '~/lib/checkin/copy'
import { PrimaryRouteLayout } from '~/components/layout/PrimaryRouteLayout'
import { LoadingState } from '~/components/ui'
import { DogChip } from '~/components/parks/DogChip'
import type { HeatmapDog } from '~/components/parks/DogChip'
import { FeedCard } from '~/components/parks/FeedCard'
import type { FeedItem } from '~/components/parks/FeedCard'
import { InlineReportForm } from '~/components/parks/InlineReportForm'
import type { MyDog } from '~/components/parks/InlineReportForm'
import { ReportBadge } from '~/components/parks/ReportBadge'
import type { Report } from '~/components/parks/ReportBadge'
import { FeatureBadges } from '~/components/parks/FeatureBadges'
import { MapEmbed } from '~/components/ui'
import { getParkDetail } from '~/lib/parks/get-park-detail.server-fn'
import type { ParkDetailResult } from '~/lib/parks/get-park-detail.server-fn'

const ParkMap = lazy(() => import('~/components/parks/ParkMap'))

export const Route = createFileRoute('/parks/$parkId')({
  head: ({ loaderData }: { loaderData?: { data?: { park?: { name: string } } } }) => ({
    meta: [{ title: loaderData?.data?.park?.name ? `${loaderData.data.park.name} — barkboard.club` : 'Parks — barkboard.club' }],
  }),
  // SSR: call plain fn directly (avoid Worker HTTP loop via /_server)
  // CSR: call wrapper which generates the HTTP POST RPC
  loader: async ({ params }) => {
    const data = import.meta.env.SSR
      ? await (await import('~/lib/parks/get-park-detail.server-impl.server')).getParkDetailFn(params.parkId)
      : await getParkDetail({ data: { parkId: params.parkId } })
    return { data }
  },
  component: ParkDetailPage,
})

// ─── Types ───────────────────────────────────────────────────────────────────

interface Park {
  id: string
  name: string
  address_text: string
  lat: number | null
  lng: number | null
  notes: string | null
  created_at: number
  features?: string | null  // JSON: { fenced?: boolean, water?: boolean, shade?: boolean, ... }
  google_maps_url?: string | null
  is_favorited?: boolean
}

interface Heatmap {
  dogCount: number
  dogs: HeatmapDog[]
}

interface ParkDetailData {
  park: Park
  heatmap: Heatmap
  activeReports: Report[]
  recentFeed: FeedItem[]
}

// ─── ParkHeatmapSection ───────────────────────────────────────────────────────

const ETA_WINDOW_MS: Record<string, number> = {
  in_5min:  5  * 60_000,
  in_15min: 15 * 60_000,
  in_30min: 30 * 60_000,
  in_1hour: 60 * 60_000,
}

function ParkHeatmapSection({ heatmap }: { heatmap: Heatmap }) {
  const now = Date.now()
  const hereNow = heatmap.dogs.filter(d => d.eta_label === 'here_now')
  const headingOver = heatmap.dogs.filter(d => {
    if (d.eta_label === 'here_now') return false
    const windowMs = ETA_WINDOW_MS[d.eta_label] ?? 60 * 60_000
    return now < d.arrived_at + 60 * 60_000 + windowMs
  })
  const totalCount = heatmap.dogCount

  return (
    <section className="mb-8">
      <div className="flex items-center gap-3 mb-4">
        <h2 className="font-display font-bold text-[color:var(--color-bark)] text-lg">
          Who's here
        </h2>
        {totalCount > 0 ? (
          <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold bg-[color:var(--color-paw)]/10 text-[color:var(--color-paw)] rounded-full px-2.5 py-0.5 border border-[color:var(--color-paw)]/20">
            {totalCount} {totalCount === 1 ? 'dog' : 'dogs'}
          </span>
        ) : (
          <span className="inline-flex items-center text-[11px] font-medium text-[color:var(--color-mud)] rounded-full px-2.5 py-0.5 bg-[color:var(--color-bone)]/60 border border-[color:var(--color-bone)]">
            Empty right now
          </span>
        )}
      </div>

      {totalCount === 0 ? (
        <div className="bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-2xl px-5 py-6 text-center">
          <p className="text-sm text-[color:var(--color-mud)]">
            No dogs checked in right now. Be the first!
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {hereNow.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold text-[color:var(--color-mud)] uppercase tracking-wide mb-2">
                {HEATMAP_HERE_NOW} ({hereNow.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {hereNow.map(dog => <DogChip key={dog.id} dog={dog} />)}
              </div>
            </div>
          )}
          {headingOver.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold text-[color:var(--color-mud)] uppercase tracking-wide mb-2">
                {HEATMAP_ON_THE_WAY} ({headingOver.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {headingOver.map(dog => (
                  <div key={dog.id} className="flex flex-col items-start">
                    <DogChip dog={dog} />
                    <span className="text-[10px] text-[color:var(--color-mud)] opacity-70 mt-0.5 pl-1">
                      {ETA_CHIP_LABELS[dog.eta_label] ?? dog.eta_label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

function ParkDetailPage() {
  const { parkId } = Route.useParams()
  const { data: loaderResult } = Route.useLoaderData()
  const [data, setData] = useState<ParkDetailData | null>(
    loaderResult ? { park: loaderResult.park as unknown as Park, heatmap: loaderResult.heatmap as unknown as Heatmap, activeReports: loaderResult.activeReports as unknown as Report[], recentFeed: loaderResult.recentFeed as unknown as FeedItem[] } : null
  )
  const [authed, setAuthed] = useState<boolean | null>(loaderResult?.authed ?? null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [myDogs, setMyDogs] = useState<MyDog[]>(loaderResult?.myDogs as unknown as MyDog[] ?? [])
  const [upvoting, setUpvoting] = useState<string | null>(null)
  const [clearing, setClearing] = useState<string | null>(null)
  const [isFavorited, setIsFavorited] = useState<boolean>(!!loaderResult?.park?.is_favorited)
  const [favoriting, setFavoriting] = useState(false)

  // Dynamic document title: update once park name is loaded
  useEffect(() => {
    const name = data?.park?.name
    if (name) {
      document.title = `${name} — barkboard.club`
      return () => { document.title = 'barkboard.club' }
    }
  }, [data?.park?.name])

  async function loadData() {
    try {
      const res = await fetch(`/api/parks/${parkId}`)
      if (!res.ok) return
      const json = await res.json() as ParkDetailData
      setData(json)
      if ('is_favorited' in json.park) setIsFavorited(!!json.park.is_favorited)
    } catch {
      // silent — stale data stays
    }
  }

  // FR14: 30s poll while focused (per spec recommendation)
  useEffect(() => {
    function onFocus() { void loadData() }
    window.addEventListener('focus', onFocus)
    intervalRef.current = setInterval(loadData, 30_000)

    return () => {
      window.removeEventListener('focus', onFocus)
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [parkId])

  async function handleUpvote(reportId: string) {
    setUpvoting(reportId)
    try {
      await fetch(`/api/reports/${reportId}/upvote`, { method: 'POST' })
      await loadData()
    } catch { /* silent */ }
    finally { setUpvoting(null) }
  }

  async function handleClear(reportId: string) {
    setClearing(reportId)
    try {
      await fetch(`/api/reports/${reportId}/clear`, { method: 'POST' })
      await loadData()
    } catch { /* silent */ }
    finally { setClearing(null) }
  }

  async function handleFavorite() {
    setFavoriting(true)
    const next = !isFavorited
    setIsFavorited(next) // optimistic
    try {
      await fetch(`/api/parks/${parkId}/favorite`, { method: next ? 'POST' : 'DELETE' })
    } catch {
      setIsFavorited(!next) // revert
    } finally {
      setFavoriting(false)
    }
  }

  if (!data) {
    return (
      <PrimaryRouteLayout>
        <Link
          to="/parks"
          className="inline-flex items-center gap-1.5 text-sm text-[color:var(--color-mud)] hover:text-[color:var(--color-bark)] mb-8 transition-colors"
        >
          <ArrowLeft size={14} /> Parks
        </Link>
        <p className="text-sm text-red-500">Park not found.</p>
      </PrimaryRouteLayout>
    )
  }

  const { park, heatmap, activeReports, recentFeed } = data

  return (
    <PrimaryRouteLayout>

      {/* Back link */}
      <Link
        to="/parks"
        className="inline-flex items-center gap-1.5 text-sm text-[color:var(--color-mud)] hover:text-[color:var(--color-bark)] mb-6 transition-colors"
      >
        <ArrowLeft size={14} /> Parks
      </Link>

      {/* Park header */}
      <div className="mb-8">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-display font-extrabold text-[color:var(--color-bark)]">
              {park.name}
            </h1>
            <p className="text-sm text-[color:var(--color-mud)] mt-1 flex items-center gap-1">
              <MapPin size={12} /> {park.address_text}
            </p>
            {park.notes && (
              <p className="text-sm text-[color:var(--color-mud)] mt-2 leading-relaxed opacity-80">
                {park.notes}
              </p>
            )}
            <FeatureBadges featuresJson={park.features} />
          </div>
          <div className="shrink-0 flex items-center gap-2">
            <button
              onClick={() => { void handleFavorite() }}
              disabled={favoriting || !authed}
              aria-label={isFavorited ? 'Remove from favorites' : 'Add to favorites'}
              title={!authed ? 'Sign in to favorite parks' : undefined}
              className="flex items-center gap-1 px-3 py-2 rounded-full border border-[color:var(--color-bone)] text-[color:var(--color-mud)] hover:text-amber-500 hover:border-amber-300 transition-colors disabled:opacity-40 text-xs font-medium"
            >
              <Star size={16} className={isFavorited ? 'fill-amber-400 text-amber-400' : ''} />
              <span className="hidden sm:inline">{isFavorited ? 'Favorited' : 'Favorite'}</span>
            </button>
            <Link
              to="/check-in"
              search={{ parkId: park.id }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              Check in
            </Link>
          </div>
        </div>

        {/* Park map — Leaflet + OSM; lazy-loaded to avoid SSR window crash */}
        {/* inline=true: half-vw 1:1 read-only, tap opens fullscreen modal */}
        {park.lat != null && park.lng != null && (
          <div className="mt-4">
            <Suspense fallback={
              <div
                className="rounded-xl bg-[color:var(--color-bone)]/40 animate-pulse flex items-center justify-center border border-[color:var(--color-bone)]"
                style={{ width: '50vw', maxWidth: 280, aspectRatio: '1 / 1' }}
              >
                <span className="text-sm text-[color:var(--color-mud)]">Loading map…</span>
              </div>
            }>
              <ParkMap lat={park.lat} lng={park.lng} name={park.name} inline />
            </Suspense>
            {/* "Open in Maps" deep-links — no API key, no quota */}
            <div className="flex gap-4 mt-2">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${park.lat},${park.lng}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-[color:var(--color-mud)] hover:text-[color:var(--color-paw)] transition-colors underline"
              >
                Google Maps
              </a>
              <a
                href={`https://maps.apple.com/?q=${encodeURIComponent(park.name)}&ll=${park.lat},${park.lng}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-[color:var(--color-mud)] hover:text-[color:var(--color-paw)] transition-colors underline"
              >
                Apple Maps
              </a>
            </div>
          </div>
        )}
      </div>

      {/* ── Heatmap ── */}
      <ParkHeatmapSection heatmap={heatmap} />

      {/* ── Condition Reports ── */}
      <section className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <h2 className="font-display font-bold text-[color:var(--color-bark)] text-lg">
            Conditions
          </h2>
          {activeReports.length === 0 && (
            <span className="text-[11px] font-medium text-green-700 bg-green-50 border border-green-200 rounded-full px-2.5 py-0.5">
              All clear
            </span>
          )}
        </div>
        {activeReports.length > 0 && (
          <p className="text-[11px] text-[color:var(--color-mud)] opacity-60 mb-3">
            Fades as conditions clear · tap "No longer here" to help
          </p>
        )}

        {activeReports.length > 0 ? (
          <div className="space-y-2 mb-4">
            {activeReports.map(report => (
              <ReportBadge
                key={report.id}
                report={report}
                onUpvote={authed ? handleUpvote : undefined}
                upvoting={upvoting}
                onClear={authed ? handleClear : undefined}
                clearing={clearing}
              />
            ))}
          </div>
        ) : (
          <div className="bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-2xl px-5 py-5 text-center mb-4">
            <p className="text-sm text-[color:var(--color-mud)]">
              No active condition reports. Park looks good!
            </p>
          </div>
        )}

        {authed === false && (
          <p className="text-xs text-[color:var(--color-mud)]">
            <Link to="/signin" search={{ redirect: undefined }} className="underline hover:text-[color:var(--color-bark)] transition-colors">Sign in</Link>{' '}
            to report a park condition.
          </p>
        )}
        {authed === true && myDogs.length === 0 && (
          <p className="text-xs text-[color:var(--color-mud)]">
            <Link to="/me/dogs" className="underline hover:text-[color:var(--color-bark)] transition-colors">Add a dog</Link>{' '}
            to report conditions.
          </p>
        )}
        {authed === true && myDogs.length > 0 && (
          <InlineReportForm
            parkId={parkId}
            myDogs={myDogs}
            onReported={() => { void loadData() }}
          />
        )}
      </section>

      {/* ── Google Maps embed — satellite context below conditions ── */}
      <MapEmbed url={park.google_maps_url} label={`Map of ${park.name}`} />

      {/* ── Recent Feed ── */}
      <section>
        <h2 className="font-display font-bold text-[color:var(--color-bark)] text-lg mb-4">
          Recent activity
        </h2>

        {authed === false && (
          <div className="bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-2xl px-5 py-6 text-center">
            <p className="text-sm text-[color:var(--color-mud)] mb-3">
              Sign in to see activity from your sniff friends at this park.
            </p>
            <Link
              to="/signin"
              search={{ redirect: undefined }}
              className="inline-flex px-4 py-2 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              Sign in
            </Link>
          </div>
        )}

        {authed === true && recentFeed.length === 0 && (
          <div className="bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-2xl px-5 py-6 text-center">
            <p className="text-sm text-[color:var(--color-mud)]">
              No recent activity from your sniff friends here yet.
            </p>
          </div>
        )}

        {authed === true && recentFeed.length > 0 && (
          <div className="bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-2xl px-5 py-2">
            {recentFeed.map(item => (
              <FeedCard key={`${item.type}-${item.id}`} item={item} />
            ))}
          </div>
        )}
      </section>

    </PrimaryRouteLayout>
  )
}
