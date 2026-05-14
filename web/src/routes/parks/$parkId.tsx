// /parks/:parkId — Park detail: heatmap + condition reports + recent feed (DR5, DR8, DR9, DR14)
// Public: heatmap + reports visible to all. Recent feed + reporting requires auth (friends-only, FR4).

import { createFileRoute, Link } from '@tanstack/react-router'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Waves, Ban, TriangleAlert, Dog, Trees, MapPin, ArrowLeft, ThumbsUp, Shield, Droplets, Sun, Car, Armchair, Building2, Snowflake, Flame, Droplet, X, Star } from 'lucide-react'
import { DogSilhouette } from '~/components/icons'
import { ImageUploader } from '~/lib/upload/ImageUploader'
import type { IdleSlotProps } from '~/lib/upload/ImageUploader'
import { relativeTime } from '~/lib/utils/relativeTime'
import { HEATMAP_HERE_NOW, HEATMAP_ON_THE_WAY, ETA_CHIP_LABELS } from '~/lib/checkin/copy'
import { PrimaryRouteLayout } from '~/components/layout/PrimaryRouteLayout'
import {
  CONDITION_STALE_CHIP,
  CONDITION_CLEAR_LABEL,
  CONDITION_STILL_HERE_LABEL,
  CONDITION_STILL_HERE_CONFIRMED,
  CONDITION_CLEARED_CONFIRMED,
  conditionStalenessLabel,
} from '~/lib/copy/conditions'

const ParkMap = lazy(() => import('~/components/parks/ParkMap'))

export const Route = createFileRoute('/parks/$parkId')({
  head: () => ({ meta: [{ title: 'Parks — barkboard.club' }] }),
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
  is_favorited?: boolean
}

interface HeatmapDog {
  id: string
  name: string
  breed: string | null
  photo_url: string | null
  bio: string | null
  eta_label: string
  arrived_at: number
}

interface Heatmap {
  dogCount: number
  dogs: HeatmapDog[]
}

interface Report {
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

interface FeedCheckin {
  type: 'checkin'
  id: string
  dog_id: string
  arrived_at: number
  eta_label: string
  vibe_note: string | null
  dog_name: string
  dog_photo_url: string | null
  _ts: number
}

interface FeedPost {
  type: 'post'
  id: string
  dog_id: string
  text: string
  photo_url: string | null
  created_at: number
  dog_name: string
  dog_photo_url: string | null
  _ts: number
}

type FeedItem = FeedCheckin | FeedPost

interface MyDog {
  id: string
  name: string
  breed: string | null
  photo_url: string | null
}

interface ParkDetailData {
  park: Park
  heatmap: Heatmap
  activeReports: Report[]
  recentFeed: FeedItem[]
}

// ─── Constants ───────────────────────────────────────────────────────────────

const REPORT_META: Record<string, {
  Icon: React.ComponentType<{ size?: number; className?: string }>
  label: string
  color: string
}> = {
  // ── Safety ───────────────────────────────────────────────────────────────────
  aggressive_dog:   { Icon: TriangleAlert, label: 'Aggressive dog',   color: 'text-amber-600 bg-amber-50 border-amber-200' },
  // ── Authority / official ──────────────────────────────────────────────────────
  park_ranger:      { Icon: Shield,        label: 'Park ranger spotted', color: 'text-blue-700 bg-blue-50 border-blue-200' },
  // ── Traffic / crowd ───────────────────────────────────────────────────────────
  high_traffic:     { Icon: Dog,           label: 'High traffic',     color: 'text-orange-600 bg-orange-50 border-orange-200' },
  crowded:          { Icon: Dog,           label: 'Crowded',          color: 'text-orange-600 bg-orange-50 border-orange-200' },
  // ── Weather / environmental ───────────────────────────────────────────────────
  mud:              { Icon: Droplets,      label: 'Muddy',            color: 'text-yellow-700 bg-yellow-50 border-yellow-200' },
  ice:              { Icon: Snowflake,     label: 'Icy',              color: 'text-sky-600 bg-sky-50 border-sky-200' },
  excessive_heat:   { Icon: Flame,         label: 'Excessive heat',   color: 'text-red-500 bg-red-50 border-red-200' },
  flooded:          { Icon: Waves,         label: 'Flooded',          color: 'text-blue-600 bg-blue-50 border-blue-200' },
  // ── Structural ────────────────────────────────────────────────────────────────
  no_water:         { Icon: Droplet,       label: 'No water',         color: 'text-gray-600 bg-gray-50 border-gray-200' },
  no_fence:         { Icon: Ban,           label: 'No fence',         color: 'text-gray-600 bg-gray-50 border-gray-200' },
  broken_gate:      { Icon: TriangleAlert, label: 'Broken gate',      color: 'text-amber-600 bg-amber-50 border-amber-200' },
  broken_equipment: { Icon: TriangleAlert, label: 'Broken equipment', color: 'text-amber-600 bg-amber-50 border-amber-200' },
  closed:           { Icon: Ban,           label: 'Closed',           color: 'text-red-600 bg-red-50 border-red-200' },
}

const ETA_LABELS: Record<string, string> = {
  here_now:  'Here now',
  in_5min:   'In 5 min',
  in_15min:  'In 15 min',
  in_30min:  'In 30 min',
  in_1hour:  'In ~1 hour',
}

// ─── Feature meta ─────────────────────────────────────────────────────────────

const FEATURE_META: Record<string, {
  Icon: React.ComponentType<{ size?: number; className?: string }>
  label: string
}> = {
  fenced:          { Icon: Shield,    label: 'Fenced' },
  leash_off:       { Icon: Dog,       label: 'Off-leash' },
  water:           { Icon: Droplets,  label: 'Water' },
  shade:           { Icon: Trees,     label: 'Shade' },
  lighting:        { Icon: Sun,       label: 'Lit' },
  parking:         { Icon: Car,       label: 'Parking' },
  benches:         { Icon: Armchair,  label: 'Benches' },
  small_dog_area:  { Icon: Dog,       label: 'Small dog area' },
  restrooms:       { Icon: Building2, label: 'Restrooms' },
}

function FeatureBadges({ featuresJson }: { featuresJson: string | null | undefined }) {
  if (!featuresJson) return null
  let parsed: Record<string, boolean> = {}
  try {
    parsed = JSON.parse(featuresJson) as Record<string, boolean>
  } catch {
    return null
  }
  const active = Object.entries(parsed).filter(([, v]) => v === true)
  if (active.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1.5 mt-2">
      {active.map(([key]) => {
        const meta = FEATURE_META[key]
        if (!meta) return null
        const { Icon, label } = meta
        return (
          <span
            key={key}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[color:var(--color-bone)]/60 text-[color:var(--color-bark)] border border-[color:var(--color-bone)]"
          >
            <Icon size={11} />
            {label}
          </span>
        )
      })}
    </div>
  )
}

// ─── DogChip ─────────────────────────────────────────────────────────────────

function DogChip({ dog }: { dog: HeatmapDog }) {
  return (
    <Link
      to="/dogs/$dogId"
      params={{ dogId: dog.id }}
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] hover:border-[color:var(--color-paw)]/40 transition-colors group"
    >
      {dog.photo_url ? (
        <img
          src={dog.photo_url}
          alt={dog.name}
          className="w-6 h-6 rounded-full object-cover border border-[color:var(--color-bone)]"
        />
      ) : (
        <span className="w-6 h-6 rounded-full bg-[color:var(--color-bone)] flex items-center justify-center">
          <DogSilhouette size={14} className="text-[color:var(--color-mud)]" />
        </span>
      )}
      <span className="text-sm font-semibold text-[color:var(--color-bark)] group-hover:text-[color:var(--color-paw)] transition-colors">
        {dog.name}
      </span>
      {dog.breed && (
        <span className="text-xs text-[color:var(--color-mud)] hidden sm:inline">
          {dog.breed}
        </span>
      )}
    </Link>
  )
}

// ─── ReportBadge ─────────────────────────────────────────────────────────────

function ReportBadge({
  report,
  onUpvote,
  upvoting,
  onClear,
  clearing,
}: {
  report: Report
  onUpvote?: (reportId: string) => void
  upvoting?: string | null
  onClear?: (reportId: string) => void
  clearing?: string | null
}) {
  const [upvoteConfirmed, setUpvoteConfirmed] = useState(false)
  const [clearConfirmed, setClearConfirmed] = useState(false)

  const meta = REPORT_META[report.kind] ?? {
    Icon: TriangleAlert,
    label: report.kind,
    color: 'text-gray-600 bg-gray-50 border-gray-200',
  }
  const { Icon, label, color } = meta
  // Structural conditions (null expires_at) never go stale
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
          <span className="inline-block text-[10px] font-medium bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded mt-0.5">
            {CONDITION_STALE_CHIP}
          </span>
        )}
        <div className="flex items-center gap-2 mt-1 flex-wrap">
          <p className="text-xs opacity-60">
            {report.reporter_dog_name} · {stalenessLabel}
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

// ─── FeedCard ────────────────────────────────────────────────────────────────

function FeedCard({ item }: { item: FeedItem }) {
  return (
    <div className="flex gap-3 py-3 border-b border-[color:var(--color-bone)] last:border-0">
      {/* Dog avatar */}
      <div className="shrink-0">
        {item.dog_photo_url ? (
          <img
            src={item.dog_photo_url}
            alt={item.dog_name}
            className="w-9 h-9 rounded-full object-cover border border-[color:var(--color-bone)]"
          />
        ) : (
          <span className="w-9 h-9 rounded-full bg-[color:var(--color-bone)] flex items-center justify-center">
            <DogSilhouette size={18} className="text-[color:var(--color-mud)]" />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Link
            to="/dogs/$dogId"
            params={{ dogId: item.dog_id }}
            className="text-sm font-semibold text-[color:var(--color-bark)] hover:text-[color:var(--color-paw)] transition-colors"
          >
            {item.dog_name}
          </Link>
          {item.type === 'checkin' && (
            <span className="text-xs text-[color:var(--color-mud)]">
              checked in · {ETA_LABELS[item.eta_label] ?? item.eta_label}
            </span>
          )}
          {item.type === 'post' && (
            <span className="text-xs text-[color:var(--color-mud)]">barked</span>
          )}
          <span className="text-xs text-[color:var(--color-mud)] ml-auto">{relativeTime(item._ts)}</span>
        </div>
        {item.type === 'checkin' && item.vibe_note && (
          <p className="text-sm text-[color:var(--color-bark)] mt-0.5 italic">"{item.vibe_note}"</p>
        )}
        {item.type === 'post' && (
          <>
            <p className="text-sm text-[color:var(--color-bark)] mt-0.5">{item.text}</p>
            {item.photo_url && (
              <img
                src={item.photo_url}
                alt="bark photo"
                className="mt-2 rounded-xl max-h-48 object-cover border border-[color:var(--color-bone)]"
              />
            )}
          </>
        )}
      </div>
    </div>
  )
}

// ─── InlineReportForm ────────────────────────────────────────────────────────

// Transient conditions users can actively report (ordered by sort priority)
const REPORT_KINDS_SIMPLE: Record<string, string> = {
  aggressive_dog: 'Aggressive dog',
  park_ranger:    'Park ranger spotted',
  high_traffic:   'High traffic',
  crowded:        'Crowded',
  mud:            'Muddy',
  ice:            'Icy',
  excessive_heat: 'Excessive heat',
  flooded:        'Flooded',
  no_water:       'No water',
  no_fence:       'No fence',
  broken_gate:    'Broken gate',
  broken_equipment: 'Broken equipment',
  closed:         'Closed',
}

interface InlineReportFormProps {
  parkId: string
  myDogs: MyDog[]
  onReported: () => void
}

function InlineReportForm({ parkId, myDogs, onReported }: InlineReportFormProps) {
  const [open, setOpen] = useState(false)
  const [selectedDogId, setSelectedDogId] = useState<string>(myDogs[0]?.id ?? '')
  const [kind, setKind] = useState('crowded')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reportPhotoUrl, setReportPhotoUrl] = useState<string | null>(null)

  // sync selectedDogId when myDogs loads
  useEffect(() => {
    if (myDogs.length > 0 && !selectedDogId) setSelectedDogId(myDogs[0].id)
  }, [myDogs, selectedDogId])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedDogId) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parkId,
          reporterDogId: selectedDogId,
          kind,
          note: note.trim() || undefined,
          photoUrl: reportPhotoUrl || undefined,
        }),
      })
      if (!res.ok) {
        const err = await res.json() as { error: unknown }
        setError(typeof err.error === 'string' ? err.error : 'Failed to submit report.')
        return
      }
      setOpen(false)
      setNote('')
      setReportPhotoUrl(null)
      onReported()
    } catch {
      setError('Network error.')
    } finally {
      setSubmitting(false)
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="text-xs text-[color:var(--color-mud)] underline hover:text-[color:var(--color-bark)] transition-colors"
      >
        Report a condition
      </button>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3 space-y-2 p-4 bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-xl">
      <p className="text-[10px] font-semibold text-[color:var(--color-mud)] uppercase tracking-wide">
        Report a condition
      </p>
      <div className="flex gap-2 flex-wrap">
        {myDogs.length > 1 && (
          <select
            aria-label="Reporting dog"
            value={selectedDogId}
            onChange={e => setSelectedDogId(e.target.value)}
            className="flex-1 min-w-[120px] rounded-xl border border-[color:var(--color-bone)] bg-white px-2 py-1.5 text-base text-[color:var(--color-bark)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
          >
            {myDogs.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        )}
        <select
          aria-label="Condition type"
          value={kind}
          onChange={e => setKind(e.target.value)}
          className="flex-1 min-w-[120px] rounded-xl border border-[color:var(--color-bone)] bg-white px-2 py-1.5 text-base text-[color:var(--color-bark)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
        >
          {Object.entries(REPORT_KINDS_SIMPLE).map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </select>
      </div>
      <input
        type="text"
        aria-label="Condition note (optional)"
        value={note}
        onChange={e => setNote(e.target.value.slice(0, 200))}
        placeholder="Note (optional)"
        className="w-full rounded-xl border border-[color:var(--color-bone)] bg-white px-3 py-1.5 text-base text-[color:var(--color-bark)] placeholder:text-[color:var(--color-mud)]/50 focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
      />
      {/* Photo evidence (optional) */}
      <div>
        <ImageUploader
          kind="report"
          optional
          Idle={({ onSelect }: IdleSlotProps) => (
            <button
              type="button"
              onClick={onSelect}
              className="text-xs text-[color:var(--color-mud)] underline hover:text-[color:var(--color-bark)] transition-colors"
            >
              + Add photo evidence (optional)
            </button>
          )}
          Done={({ photoUrl, localUrl, onReset }) => (
            <div className="relative w-20 h-20">
              <img src={localUrl ?? photoUrl} alt="Evidence" className="w-20 h-20 object-cover rounded-lg border border-[color:var(--color-bone)]" />
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => { setReportPhotoUrl(null); onReset() }}
                className="absolute -top-1 -right-1 bg-white border border-[color:var(--color-bone)] rounded-full w-4 h-4 flex items-center justify-center text-[color:var(--color-mud)] hover:text-red-500 text-[10px]"
              >
                <span aria-hidden>✕</span>
              </button>
            </div>
          )}
          onUploaded={({ photoUrl }) => setReportPhotoUrl(photoUrl)}
        />
      </div>
      {error && <p className="text-[10px] text-red-500">{error}</p>}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={submitting || !selectedDogId}
          className="flex-1 py-1.5 rounded-full bg-[color:var(--color-mud)] text-white text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-40"
        >
          {submitting ? 'Reporting…' : 'Submit'}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="px-3 py-1.5 rounded-full border border-[color:var(--color-bone)] text-xs text-[color:var(--color-mud)] hover:bg-[color:var(--color-bone)] transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

function ParkDetailPage() {
  const { parkId } = Route.useParams()
  const [data, setData] = useState<ParkDetailData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [authed, setAuthed] = useState<boolean | null>(null)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [myDogs, setMyDogs] = useState<MyDog[]>([])
  const [upvoting, setUpvoting] = useState<string | null>(null)
  const [clearing, setClearing] = useState<string | null>(null)
  const [isFavorited, setIsFavorited] = useState<boolean>(false)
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
      if (!res.ok) {
        if (res.status === 404) {
          setError('Park not found.')
        } else {
          setError('Failed to load park.')
        }
        return
      }
      const json = await res.json() as ParkDetailData
      setData(json)
      if ('is_favorited' in json.park) setIsFavorited(!!json.park.is_favorited)
      setError(null)
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    // Load session + dogs for report form
    fetch('/api/auth/get-session')
      .then(r => r.json() as Promise<{ user?: unknown } | null>)
      .then(d => {
        const isAuthed = !!(d && d.user)
        setAuthed(isAuthed)
        if (isAuthed) {
          fetch('/api/dogs')
            .then(r => r.json() as Promise<MyDog[]>)
            .then(setMyDogs)
            .catch(() => {})
        }
      })
      .catch(() => setAuthed(false))

    loadData()

    // FR14: 30s poll while focused (per spec recommendation)
    function onFocus() { void loadData() }
    window.addEventListener('focus', onFocus)
    intervalRef.current = setInterval(loadData, 30_000)

    return () => {
      window.removeEventListener('focus', onFocus)
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [parkId])

  useEffect(() => {
    const name = data?.park?.name
    if (name) {
      document.title = `${name} — barkboard.club`
      return () => { document.title = 'barkboard.club' }
    }
  }, [data?.park?.name])

  async function handleUpvote(reportId: string) {
    setUpvoting(reportId)
    try {
      await fetch(`/api/reports/${reportId}/upvote`, { method: 'POST' })
      await loadData()
    } catch {
      // silent
    } finally {
      setUpvoting(null)
    }
  }

  async function handleClear(reportId: string) {
    setClearing(reportId)
    try {
      await fetch(`/api/reports/${reportId}/clear`, { method: 'POST' })
      await loadData()
    } catch {
      // silent
    } finally {
      setClearing(null)
    }
  }

  async function handleFavorite() {
    setFavoriting(true)
    const next = !isFavorited
    setIsFavorited(next) // optimistic
    try {
      await fetch(`/api/parks/${parkId}/favorite`, {
        method: next ? 'POST' : 'DELETE',
      })
    } catch {
      setIsFavorited(!next) // revert
    } finally {
      setFavoriting(false)
    }
  }

  if (loading) {
    return (
      <PrimaryRouteLayout>
        <div className="text-center py-16 text-[color:var(--color-mud)] text-sm">Loading…</div>
      </PrimaryRouteLayout>
    )
  }

  if (error || !data) {
    return (
      <PrimaryRouteLayout>
        <Link
          to="/parks"
          className="inline-flex items-center gap-1.5 text-sm text-[color:var(--color-mud)] hover:text-[color:var(--color-bark)] mb-8 transition-colors"
        >
          <ArrowLeft size={14} /> Parks
        </Link>
        <p className="text-sm text-red-500">{error ?? 'Unknown error.'}</p>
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
              <Star
                size={16}
                className={isFavorited ? 'fill-amber-400 text-amber-400' : ''}
              />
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
      {(() => {
        // ETA window durations for "heading over" expiry filtering
        const ETA_WINDOW_MS: Record<string, number> = {
          in_5min:  5  * 60_000,
          in_15min: 15 * 60_000,
          in_30min: 30 * 60_000,
          in_1hour: 60 * 60_000,
        }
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
                {/* Here now */}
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

                {/* Heading over */}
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
      })()}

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
