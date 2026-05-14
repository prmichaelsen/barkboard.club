// /parks — Park directory + check-ins (DR5, FR8)
// Public: anyone can browse parks and see active check-ins.
// Parks are now ingested by bark-park-researcher; users cannot add parks from the UI.
// Auth required to check in.

import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import React from 'react'
import { Waves, Ban, TriangleAlert, Dog, ThumbsUp, MapPin, Shield, Star, Droplets, Droplet, Snowflake, Flame } from 'lucide-react'
import { PrimaryRouteLayout } from '~/components/layout/PrimaryRouteLayout'
import { LoadingState, EmptyState } from '~/components/ui'

export const Route = createFileRoute('/parks/')({
  head: () => ({ meta: [{ title: 'Parks — barkboard.club' }] }),
  component: ParksPage,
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
  active_dog_count: number
  active_report_count: number
  is_favorited?: boolean
}

interface Dog {
  id: string
  name: string
  breed: string | null
  photo_url: string | null
}

interface ActiveCheckin {
  id: string
  dogId: string
  dogName: string
  dogBreed: string | null
  dogPhotoUrl: string | null
  etaLabel: string
  vibeNote: string | null
  arrivedAt: number
}

// ─── Constants ───────────────────────────────────────────────────────────────

const ETA_LABELS: Record<string, string> = {
  here_now: 'Here now',
  in_5min: 'In 5 min',
  in_15min: 'In 15 min',
  in_30min: 'In 30 min',
  in_1hour: 'In ~1 hour',
}

const REPORT_KINDS: Record<string, { Icon: React.ComponentType<{ size?: number; className?: string }>; label: string }> = {
  // Safety
  aggressive_dog:   { Icon: TriangleAlert, label: 'Aggressive dog' },
  // Authority / official
  park_ranger:      { Icon: Shield,        label: 'Park ranger spotted' },
  // Traffic / crowd
  high_traffic:     { Icon: Dog,           label: 'High traffic' },
  crowded:          { Icon: Dog,           label: 'Crowded' },          // legacy alias
  // Weather / environmental
  mud:              { Icon: Droplets,      label: 'Muddy' },
  ice:              { Icon: Snowflake,     label: 'Icy' },
  excessive_heat:   { Icon: Flame,         label: 'Excessive heat' },
  flooded:          { Icon: Waves,         label: 'Flooded' },          // legacy
  // Structural
  no_water:         { Icon: Droplet,       label: 'No water' },
  no_fence:         { Icon: Ban,           label: 'No fence' },
  broken_gate:      { Icon: TriangleAlert, label: 'Broken gate' },
  broken_equipment: { Icon: TriangleAlert, label: 'Broken equipment' },
  closed:           { Icon: Ban,           label: 'Closed' },           // legacy
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatTimeRemaining(expiresAt: number): string {
  const ms = expiresAt - Date.now()
  if (ms <= 0) return 'expired'
  const mins = Math.floor(ms / 60_000)
  if (mins < 60) return `${mins}m left`
  const hrs = Math.floor(mins / 60)
  const rem = mins % 60
  return rem > 0 ? `${hrs}h ${rem}m left` : `${hrs}h left`
}

// ─── ReportsPanel ─────────────────────────────────────────────────────────────

interface Report {
  id: string
  kind: string
  note: string | null
  created_at: number
  expires_at: number
  upvotes: number
  reporter_dog_name: string
}

interface ReportsPanelProps {
  park: Park
  authed: boolean
  myDogs: Dog[]
}

function ReportsPanel({ park, authed, myDogs }: ReportsPanelProps) {
  const [reports, setReports] = useState<Report[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedDogId, setSelectedDogId] = useState<string>('')
  const [selectedKind, setSelectedKind] = useState<string>('crowded')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [upvoting, setUpvoting] = useState<string | null>(null)

  // Default dog to first in list
  useEffect(() => {
    if (myDogs.length > 0 && !selectedDogId) setSelectedDogId(myDogs[0].id)
  }, [myDogs, selectedDogId])

  useEffect(() => {
    fetch(`/api/parks/${park.id}/reports`)
      .then(r => r.json() as Promise<Report[]>)
      .then(setReports)
      .catch(() => setReports([]))
      .finally(() => setLoading(false))
  }, [park.id])

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedDogId) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parkId: park.id,
          reporterDogId: selectedDogId,
          kind: selectedKind,
          note: note.trim() || undefined,
        }),
      })
      if (!res.ok) {
        const err = await res.json() as { error: unknown }
        setSubmitError(typeof err.error === 'string' ? err.error : 'Failed to submit report.')
        return
      }
      // Refresh
      const updated = await fetch(`/api/parks/${park.id}/reports`).then(r => r.json() as Promise<Report[]>)
      setReports(updated)
      setNote('')
    } catch {
      setSubmitError('Network error.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleUpvote(reportId: string) {
    setUpvoting(reportId)
    try {
      await fetch(`/api/reports/${reportId}/upvote`, { method: 'POST' })
      const updated = await fetch(`/api/parks/${park.id}/reports`).then(r => r.json() as Promise<Report[]>)
      setReports(updated)
    } catch {
      // silent
    } finally {
      setUpvoting(null)
    }
  }

  return (
    <div className="mt-3 border-t border-[color:var(--color-bone)] pt-3 space-y-3">
      <p className="text-[10px] font-semibold text-[color:var(--color-mud)] uppercase tracking-wide">
        Park conditions
      </p>

      {/* Active reports list */}
      {loading ? (
        <LoadingState size="sm" />
      ) : reports && reports.length > 0 ? (
        <ul className="space-y-1.5">
          {reports.map(r => {
            const kind = REPORT_KINDS[r.kind] ?? { Icon: TriangleAlert, label: r.kind }
            const KindIcon = kind.Icon
            return (
              <li key={r.id} className="flex items-start justify-between gap-2 text-xs">
                <div className="min-w-0 flex-1">
                  <span className="font-medium text-[color:var(--color-bark)]">
                    <KindIcon size={12} className="inline mr-1" />{kind.label}
                  </span>
                  {r.note && (
                    <span className="text-[color:var(--color-mud)] italic"> · {r.note}</span>
                  )}
                  <span className="ml-1 text-[10px] text-[color:var(--color-mud)] opacity-60">
                    ({formatTimeRemaining(r.expires_at)})
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] text-[color:var(--color-mud)]">
                    <ThumbsUp size={10} className="inline mr-0.5" />{r.upvotes}
                  </span>
                  {authed && (
                    <button
                      onClick={() => handleUpvote(r.id)}
                      disabled={upvoting === r.id}
                      aria-label={upvoting === r.id ? `Upvoting ${kind.label}…` : `Upvote: ${kind.label}`}
                      className="text-[10px] font-semibold text-[color:var(--color-mud)] border border-[color:var(--color-bone)] rounded-full px-2 py-0.5 hover:bg-[color:var(--color-cloud)] transition-colors disabled:opacity-50"
                    >
                      {upvoting === r.id ? '…' : '+1'}
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-xs text-[color:var(--color-mud)] italic">No active reports.</p>
      )}

      {/* Submit report form (auth + dogs required) */}
      {authed && myDogs.length > 0 && (
        <form onSubmit={handleSubmitReport} className="space-y-2 pt-1 border-t border-[color:var(--color-bone)]">
          <p className="text-[10px] font-semibold text-[color:var(--color-mud)] uppercase tracking-wide">
            Report a condition
          </p>
          <div className="flex gap-2">
            {/* Dog picker */}
            {myDogs.length > 1 && (
              <select
                aria-label="Reporting dog"
                value={selectedDogId}
                onChange={e => setSelectedDogId(e.target.value)}
                className="flex-1 rounded-xl border border-[color:var(--color-bone)] bg-[color:var(--color-cloud)] px-2 py-1.5 text-base text-[color:var(--color-bark)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
              >
                {myDogs.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            )}
            {/* Kind picker */}
            <select
              aria-label="Condition type"
              value={selectedKind}
              onChange={e => setSelectedKind(e.target.value)}
              className="flex-1 rounded-xl border border-[color:var(--color-bone)] bg-[color:var(--color-cloud)] px-2 py-1.5 text-base text-[color:var(--color-bark)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
            >
              {Object.entries(REPORT_KINDS).map(([val, { label }]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
          </div>
          <input
            type="text"
            aria-label="Condition note (optional)"
            value={note}
            onChange={e => setNote(e.target.value.slice(0, 200))}
            placeholder="Note (optional, 200 chars)"
            className="w-full rounded-xl border border-[color:var(--color-bone)] bg-[color:var(--color-cloud)] px-3 py-1.5 text-base text-[color:var(--color-bark)] placeholder:text-[color:var(--color-mud)]/50 focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
          />
          {submitError && <p className="text-[10px] text-red-500">{submitError}</p>}
          <button
            type="submit"
            disabled={submitting || !selectedDogId}
            className="w-full py-1.5 rounded-full bg-[color:var(--color-mud)] text-white text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-40"
          >
            {submitting ? 'Reporting…' : 'Submit report'}
          </button>
        </form>
      )}

      {authed && myDogs.length === 0 && (
        <p className="text-xs text-[color:var(--color-mud)] italic">
          Add a dog to submit reports.
        </p>
      )}

      {!authed && (
        <p className="text-xs text-[color:var(--color-mud)]">
          <Link to="/signin" search={{ redirect: undefined }} className="underline text-[color:var(--color-paw)]">Sign in</Link>{' '}
          to report conditions.
        </p>
      )}
    </div>
  )
}

// ─── CheckinPanel ────────────────────────────────────────────────────────────

interface CheckinPanelProps {
  park: Park
  authed: boolean
  myDogs: Dog[]
}

function CheckinPanel({ park, authed, myDogs }: CheckinPanelProps) {
  const [checkins, setCheckins] = useState<ActiveCheckin[] | null>(null)
  const [loadingCheckins, setLoadingCheckins] = useState(true)
  const [selectedDogIds, setSelectedDogIds] = useState<string[]>([])
  const [etaLabel, setEtaLabel] = useState('here_now')
  const [vibeNote, setVibeNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [departing, setDeparting] = useState<string | null>(null)

  useEffect(() => {
    fetch(`/api/parks/${park.id}/checkins`)
      .then(r => r.json() as Promise<ActiveCheckin[]>)
      .then(setCheckins)
      .catch(() => setCheckins([]))
      .finally(() => setLoadingCheckins(false))
  }, [park.id])

  // Determine which of my dogs are already checked in
  const myCheckedInDogIds = new Set(
    checkins
      ? checkins
          .filter(c => myDogs.some(d => d.id === c.dogId))
          .map(c => c.dogId)
      : [],
  )
  const myActiveCheckins = checkins
    ? checkins.filter(c => myDogs.some(d => d.id === c.dogId))
    : []

  function toggleDog(dogId: string) {
    setSelectedDogIds(prev =>
      prev.includes(dogId) ? prev.filter(id => id !== dogId) : [...prev, dogId],
    )
  }

  async function handleCheckin(e: React.FormEvent) {
    e.preventDefault()
    if (selectedDogIds.length === 0) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      const res = await fetch('/api/checkins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parkId: park.id,
          dogIds: selectedDogIds,
          etaLabel,
          vibeNote: vibeNote.trim() || undefined,
        }),
      })
      if (!res.ok) {
        const err = await res.json() as { error: unknown }
        setSubmitError(typeof err.error === 'string' ? err.error : 'Check-in failed.')
        return
      }
      // Refresh checkins
      const updated = await fetch(`/api/parks/${park.id}/checkins`).then(r =>
        r.json() as Promise<ActiveCheckin[]>,
      )
      setCheckins(updated)
      setSelectedDogIds([])
      setVibeNote('')
    } catch {
      setSubmitError('Network error. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDepart(checkinId: string) {
    setDeparting(checkinId)
    try {
      await fetch(`/api/checkins/${checkinId}/depart`, { method: 'POST' })
      const updated = await fetch(`/api/parks/${park.id}/checkins`).then(r =>
        r.json() as Promise<ActiveCheckin[]>,
      )
      setCheckins(updated)
    } catch {
      // Silent fail — refresh on next open
    } finally {
      setDeparting(null)
    }
  }

  const availableDogsToCheckIn = myDogs.filter(d => !myCheckedInDogIds.has(d.id))

  return (
    <div className="mt-3 border-t border-[color:var(--color-bone)] pt-3 space-y-3">
      {/* Active checkins list */}
      {loadingCheckins ? (
        <LoadingState size="sm" />
      ) : checkins && checkins.length > 0 ? (
        <ul className="space-y-1.5">
          {checkins.map(c => {
            const isMine = myDogs.some(d => d.id === c.dogId)
            return (
              <li key={c.id} className="flex items-center justify-between gap-2">
                <span className="text-xs text-[color:var(--color-bark)] min-w-0 truncate">
                  <span className="font-medium">{c.dogName}</span>
                  {c.dogBreed && (
                    <span className="text-[color:var(--color-mud)]"> ({c.dogBreed})</span>
                  )}{' '}
                  <span className="text-[color:var(--color-mud)]">
                    — {ETA_LABELS[c.etaLabel] ?? c.etaLabel}
                  </span>
                  {c.vibeNote && (
                    <span className="text-[color:var(--color-mud)] italic"> · {c.vibeNote}</span>
                  )}
                </span>
                {isMine && (
                  <button
                    onClick={() => handleDepart(c.id)}
                    disabled={departing === c.id}
                    aria-label={departing === c.id ? `Leaving ${c.dogName}…` : `Leave — ${c.dogName}`}
                    className="shrink-0 text-[10px] font-semibold text-[color:var(--color-mud)] border border-[color:var(--color-bone)] rounded-full px-2 py-0.5 hover:bg-[color:var(--color-cloud)] transition-colors disabled:opacity-50"
                  >
                    {departing === c.id ? '…' : 'Leave'}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-xs text-[color:var(--color-mud)] italic">No dogs here right now.</p>
      )}

      {/* Check-in form (auth required) */}
      {authed && availableDogsToCheckIn.length > 0 && (
        <form onSubmit={handleCheckin} className="space-y-2 pt-1 border-t border-[color:var(--color-bone)]">
          <p className="text-[10px] font-semibold text-[color:var(--color-mud)] uppercase tracking-wide">
            Check in your dogs
          </p>
          {/* Dog picker */}
          <div className="flex flex-wrap gap-1.5">
            {availableDogsToCheckIn.map(dog => (
              <button
                key={dog.id}
                type="button"
                onClick={() => toggleDog(dog.id)}
                aria-pressed={selectedDogIds.includes(dog.id)}
                className={`text-xs rounded-full px-3 py-1 border transition-colors ${
                  selectedDogIds.includes(dog.id)
                    ? 'bg-[color:var(--color-paw)] text-white border-[color:var(--color-paw)]'
                    : 'border-[color:var(--color-bone)] text-[color:var(--color-bark)] hover:bg-[color:var(--color-cloud)]'
                }`}
              >
                {dog.name}
              </button>
            ))}
          </div>
          {/* ETA selector */}
          <select
            aria-label="When are you arriving"
            value={etaLabel}
            onChange={e => setEtaLabel(e.target.value)}
            className="w-full rounded-xl border border-[color:var(--color-bone)] bg-[color:var(--color-cloud)] px-3 py-1.5 text-base text-[color:var(--color-bark)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
          >
            {Object.entries(ETA_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
          {/* Vibe note */}
          <input
            type="text"
            aria-label="Vibe note (optional)"
            value={vibeNote}
            onChange={e => setVibeNote(e.target.value.slice(0, 140))}
            placeholder="Vibe note (optional, 140 chars)"
            className="w-full rounded-xl border border-[color:var(--color-bone)] bg-[color:var(--color-cloud)] px-3 py-1.5 text-base text-[color:var(--color-bark)] placeholder:text-[color:var(--color-mud)]/50 focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
          />
          {submitError && <p className="text-[10px] text-red-500">{submitError}</p>}
          <button
            type="submit"
            disabled={submitting || selectedDogIds.length === 0}
            className="w-full py-2 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-40"
          >
            {submitting ? 'Checking in…' : 'Check in'}
          </button>
        </form>
      )}

      {/* My dogs already checked in — show leave buttons (handled inline above) */}
      {authed && myDogs.length === 0 && (
        <p className="text-xs text-[color:var(--color-mud)] italic">
          Add a dog to your profile to check in.
        </p>
      )}

      {!authed && (
        <p className="text-xs text-[color:var(--color-mud)]">
          <Link to="/signin" search={{ redirect: undefined }} className="underline text-[color:var(--color-paw)]">
            Sign in
          </Link>{' '}
          to check in.
        </p>
      )}
    </div>
  )
}

// ─── ParkListItem ────────────────────────────────────────────────────────────

interface ParkListItemProps {
  park: Park
  authed: boolean
  myDogs: Dog[]
  isExpanded: boolean
  onToggle: (parkId: string) => void
}

function ParkListItem({ park, authed, myDogs, isExpanded, onToggle }: ParkListItemProps) {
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
