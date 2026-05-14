// /parks/:parkId — Park detail: heatmap + condition reports + recent feed (DR5, DR8, DR9, DR14)
// Public: heatmap + reports visible to all. Recent feed + reporting requires auth (friends-only, FR4).

import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { Waves, Ban, TriangleAlert, Dog, Bone, Trees, MapPin, ArrowLeft, RefreshCw, Plus, X, ChevronDown } from 'lucide-react'
import { DogSilhouette } from '~/components/icons'

export const Route = createFileRoute('/parks/$parkId')({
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
}

interface HeatmapDog {
  id: string
  name: string
  breed: string | null
  photo_url: string | null
  bio: string | null
}

interface Heatmap {
  dogCount: number
  dogs: HeatmapDog[]
}

interface Report {
  id: string
  kind: string
  note: string | null
  expires_at: number
  upvotes: number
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
}

interface ParkDetailData {
  park: Park
  heatmap: Heatmap
  activeReports: Report[]
  recentFeed: FeedItem[]
}

// ─── Report kinds ─────────────────────────────────────────────────────────────

const REPORT_KINDS = [
  { value: 'flooded',         label: 'Flooded',         desc: 'Water on the ground' },
  { value: 'closed',          label: 'Closed',          desc: 'Gate locked or blocked' },
  { value: 'aggressive_dog',  label: 'Aggressive dog',  desc: 'Unsafe dog at the park' },
  { value: 'crowded',         label: 'Crowded',         desc: 'Very busy right now' },
  { value: 'treats',          label: 'Treats spotted',  desc: 'Treats available here' },
  { value: 'shady_spot_open', label: 'Shady spot',      desc: 'Cool shady area open' },
] as const

// ─── Constants ───────────────────────────────────────────────────────────────

const REPORT_META: Record<string, {
  Icon: React.ComponentType<{ size?: number; className?: string }>
  label: string
  color: string
}> = {
  flooded:        { Icon: Waves,         label: 'Flooded',        color: 'text-blue-600 bg-blue-50 border-blue-200' },
  closed:         { Icon: Ban,           label: 'Closed',         color: 'text-red-600 bg-red-50 border-red-200' },
  aggressive_dog: { Icon: TriangleAlert, label: 'Aggressive dog', color: 'text-amber-600 bg-amber-50 border-amber-200' },
  crowded:        { Icon: Dog,           label: 'Crowded',        color: 'text-orange-600 bg-orange-50 border-orange-200' },
  treats:         { Icon: Bone,          label: 'Treats spotted', color: 'text-green-600 bg-green-50 border-green-200' },
  shady_spot_open:{ Icon: Trees,         label: 'Shady spot',     color: 'text-teal-600 bg-teal-50 border-teal-200' },
}

const ETA_LABELS: Record<string, string> = {
  here_now:  'Here now',
  in_5min:   'In 5 min',
  in_15min:  'In 15 min',
  in_30min:  'In 30 min',
  in_1hour:  'In ~1 hour',
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function relativeTime(ts: number): string {
  const diff = Date.now() - ts
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

function PawIcon() {
  return <span aria-hidden className="text-[color:var(--color-paw)]">🐾</span>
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

function ReportBadge({ report }: { report: Report }) {
  const meta = REPORT_META[report.kind] ?? {
    Icon: TriangleAlert,
    label: report.kind,
    color: 'text-gray-600 bg-gray-50 border-gray-200',
  }
  const { Icon, label, color } = meta
  const expiresIn = report.expires_at - Date.now()
  const minsLeft = Math.max(0, Math.floor(expiresIn / 60_000))
  const hrsLeft = Math.floor(minsLeft / 60)
  const expiryLabel = hrsLeft > 0 ? `${hrsLeft}h left` : `${minsLeft}m left`

  return (
    <div className={`flex items-start gap-3 px-4 py-3 rounded-xl border ${color}`}>
      <Icon size={18} className="shrink-0 mt-0.5" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{label}</p>
        {report.note && (
          <p className="text-xs mt-0.5 opacity-80">{report.note}</p>
        )}
        <p className="text-xs mt-1 opacity-60">
          Reported by {report.reporter_dog_name} · {relativeTime(report.created_at)} · {expiryLabel}
          {report.upvotes > 0 && ` · ${report.upvotes} +1`}
        </p>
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
            <span className="text-xs text-[color:var(--color-mud)]">posted</span>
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
                alt="post photo"
                className="mt-2 rounded-xl max-h-48 object-cover border border-[color:var(--color-bone)]"
              />
            )}
          </>
        )}
      </div>
    </div>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

function ParkDetailPage() {
  const { parkId } = Route.useParams()
  const [data, setData] = useState<ParkDetailData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [authed, setAuthed] = useState<boolean | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Report form state
  const [myDogs, setMyDogs] = useState<MyDog[]>([])
  const [reportOpen, setReportOpen] = useState(false)
  const [reportKind, setReportKind] = useState<string>('')
  const [reportDogId, setReportDogId] = useState<string>('')
  const [reportNote, setReportNote] = useState('')
  const [reportSubmitting, setReportSubmitting] = useState(false)
  const [reportError, setReportError] = useState<string | null>(null)
  const [reportSuccess, setReportSuccess] = useState<string | null>(null)

  async function loadData(isRefresh = false) {
    if (isRefresh) setRefreshing(true)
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
      setError(null)
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
      setRefreshing(false)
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
            .then(dogs => {
              setMyDogs(dogs)
              if (dogs.length > 0) setReportDogId(dogs[0].id)
            })
            .catch(() => {})
        }
      })
      .catch(() => setAuthed(false))

    loadData()

    // FR14: 30s poll while focused (per spec recommendation)
    function onFocus() { void loadData(true) }
    window.addEventListener('focus', onFocus)
    intervalRef.current = setInterval(() => loadData(true), 30_000)

    return () => {
      window.removeEventListener('focus', onFocus)
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
  }, [parkId])

  async function handleReportSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!reportKind || !reportDogId) return
    setReportSubmitting(true)
    setReportError(null)
    setReportSuccess(null)
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parkId,
          reporterDogId: reportDogId,
          kind: reportKind,
          note: reportNote.trim() || undefined,
        }),
      })
      if (!res.ok) {
        const err = await res.json() as { error: unknown }
        setReportError(typeof err.error === 'string' ? err.error : 'Report failed.')
        return
      }
      const meta = REPORT_KINDS.find(k => k.value === reportKind)
      setReportSuccess(meta ? `"${meta.label}" report submitted.` : 'Report submitted.')
      setReportKind('')
      setReportNote('')
      setReportOpen(false)
      void loadData(true)
    } catch {
      setReportError('Network error. Please try again.')
    } finally {
      setReportSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        <div className="text-center py-16 text-[color:var(--color-mud)] text-sm">Loading…</div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        <Link
          to="/parks"
          className="inline-flex items-center gap-1.5 text-sm text-[color:var(--color-mud)] hover:text-[color:var(--color-bark)] mb-8 transition-colors"
        >
          <ArrowLeft size={14} /> Parks
        </Link>
        <p className="text-sm text-red-500">{error ?? 'Unknown error.'}</p>
      </div>
    )
  }

  const { park, heatmap, activeReports, recentFeed } = data

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">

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
            <h1 className="text-3xl font-display font-extrabold text-[color:var(--color-bark)] flex items-center gap-2 flex-wrap">
              <PawIcon /> {park.name}
            </h1>
            <p className="text-sm text-[color:var(--color-mud)] mt-1 flex items-center gap-1">
              <MapPin size={12} /> {park.address_text}
            </p>
            {park.notes && (
              <p className="text-sm text-[color:var(--color-mud)] mt-2 leading-relaxed opacity-80">
                {park.notes}
              </p>
            )}
          </div>
          <div className="flex flex-col items-end gap-2 shrink-0">
            <Link
              to="/check-in"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              Check in
            </Link>
            <button
              onClick={() => loadData(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1 text-xs text-[color:var(--color-mud)] hover:text-[color:var(--color-bark)] transition-colors disabled:opacity-40"
            >
              <RefreshCw size={11} className={refreshing ? 'animate-spin' : ''} />
              {refreshing ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
        </div>
      </div>

      {/* ── Heatmap ── */}
      <section className="mb-8">
        <div className="flex items-center gap-3 mb-4">
          <h2 className="font-display font-bold text-[color:var(--color-bark)] text-lg">
            Who's here
          </h2>
          {heatmap.dogCount > 0 ? (
            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold bg-[color:var(--color-paw)]/10 text-[color:var(--color-paw)] rounded-full px-2.5 py-0.5 border border-[color:var(--color-paw)]/20">
              🐾 {heatmap.dogCount} {heatmap.dogCount === 1 ? 'dog' : 'dogs'} now
            </span>
          ) : (
            <span className="inline-flex items-center text-[11px] font-medium text-[color:var(--color-mud)] rounded-full px-2.5 py-0.5 bg-[color:var(--color-bone)]/60 border border-[color:var(--color-bone)]">
              Empty right now
            </span>
          )}
        </div>

        {heatmap.dogCount === 0 ? (
          <div className="bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-2xl px-5 py-6 text-center">
            <p className="text-sm text-[color:var(--color-mud)]">
              No dogs checked in right now. Be the first! 🐾
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {heatmap.dogs.map(dog => (
              <DogChip key={dog.id} dog={dog} />
            ))}
          </div>
        )}
      </section>

      {/* ── Condition Reports ── */}
      <section className="mb-8">
        <div className="flex items-center gap-3 mb-4">
          <h2 className="font-display font-bold text-[color:var(--color-bark)] text-lg">
            Conditions
          </h2>
          {activeReports.length === 0 && (
            <span className="text-[11px] font-medium text-green-700 bg-green-50 border border-green-200 rounded-full px-2.5 py-0.5">
              All clear
            </span>
          )}
        </div>

        {activeReports.length > 0 ? (
          <div className="space-y-2 mb-4">
            {activeReports.map(report => (
              <ReportBadge key={report.id} report={report} />
            ))}
          </div>
        ) : (
          <div className="bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-2xl px-5 py-5 text-center mb-4">
            <p className="text-sm text-[color:var(--color-mud)]">
              No active condition reports. Park looks good!
            </p>
          </div>
        )}

        {/* Report prompt / form — authed only */}
        {authed === false && (
          <p className="text-xs text-[color:var(--color-mud)]">
            <Link to="/signin" className="underline hover:text-[color:var(--color-bark)] transition-colors">Sign in</Link>{' '}
            to report a park condition.
          </p>
        )}

        {authed === true && reportSuccess && !reportOpen && (
          <p className="text-xs text-green-700 font-medium">{reportSuccess}</p>
        )}

        {authed === true && !reportOpen && (
          <button
            onClick={() => { setReportOpen(true); setReportSuccess(null) }}
            disabled={myDogs.length === 0}
            className="inline-flex items-center gap-1.5 text-xs text-[color:var(--color-mud)] border border-[color:var(--color-bone)] rounded-full px-3 py-1.5 hover:border-[color:var(--color-paw)]/50 hover:text-[color:var(--color-paw)] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            title={myDogs.length === 0 ? 'Add a dog first to report conditions' : undefined}
          >
            <Plus size={12} aria-hidden /> Report a condition
          </button>
        )}

        {authed === true && reportOpen && (
          <form
            onSubmit={handleReportSubmit}
            className="bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-2xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold text-[color:var(--color-mud)] uppercase tracking-wide">
                What's the condition?
              </p>
              <button
                type="button"
                onClick={() => { setReportOpen(false); setReportError(null) }}
                className="text-[color:var(--color-mud)] hover:text-[color:var(--color-bark)] transition-colors"
              >
                <X size={14} aria-hidden />
              </button>
            </div>

            {/* Kind picker */}
            <div className="grid grid-cols-2 gap-1.5">
              {REPORT_KINDS.map(k => (
                <button
                  key={k.value}
                  type="button"
                  onClick={() => setReportKind(k.value)}
                  className={`text-left rounded-xl border px-3 py-2 transition-colors ${
                    reportKind === k.value
                      ? 'bg-[color:var(--color-paw)] text-white border-[color:var(--color-paw)]'
                      : 'border-[color:var(--color-bone)] text-[color:var(--color-bark)] hover:border-[color:var(--color-paw)]/40'
                  }`}
                >
                  <p className="text-xs font-semibold leading-tight">{k.label}</p>
                  <p className={`text-[10px] mt-0.5 ${reportKind === k.value ? 'opacity-80' : 'text-[color:var(--color-mud)]'}`}>
                    {k.desc}
                  </p>
                </button>
              ))}
            </div>

            {/* Dog selector */}
            {myDogs.length > 1 && (
              <div>
                <label className="block text-[10px] font-semibold text-[color:var(--color-mud)] uppercase tracking-wide mb-1">
                  Reporting as
                </label>
                <div className="relative">
                  <select
                    value={reportDogId}
                    onChange={e => setReportDogId(e.target.value)}
                    className="w-full appearance-none rounded-xl border border-[color:var(--color-bone)] bg-white px-3 py-1.5 text-xs text-[color:var(--color-bark)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30 pr-7"
                  >
                    {myDogs.map(d => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                  <ChevronDown size={12} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[color:var(--color-mud)] pointer-events-none" aria-hidden />
                </div>
              </div>
            )}

            {/* Optional note */}
            <input
              type="text"
              value={reportNote}
              onChange={e => setReportNote(e.target.value.slice(0, 200))}
              placeholder="Add a note (optional)"
              className="w-full rounded-xl border border-[color:var(--color-bone)] bg-white px-3 py-1.5 text-xs text-[color:var(--color-bark)] placeholder:text-[color:var(--color-mud)]/50 focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
            />

            {reportError && <p className="text-[10px] text-red-500">{reportError}</p>}

            <button
              type="submit"
              disabled={reportSubmitting || !reportKind}
              className="w-full py-2 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-40"
            >
              {reportSubmitting ? 'Submitting…' : 'Submit report'}
            </button>
          </form>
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

    </div>
  )
}
