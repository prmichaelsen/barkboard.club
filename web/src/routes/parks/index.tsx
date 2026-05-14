// /parks — Park directory + add-a-park form (FR5) + check-ins (FR8)
// Public: anyone can browse parks and see active check-ins.
// Auth required to add a park or check in.

import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import React from 'react'
import { Waves, Ban, TriangleAlert, Dog, Bone, Trees, ThumbsUp, MapPin } from 'lucide-react'

export const Route = createFileRoute('/parks/')({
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
  flooded: { Icon: Waves, label: 'Flooded' },
  closed: { Icon: Ban, label: 'Closed' },
  aggressive_dog: { Icon: TriangleAlert, label: 'Aggressive dog' },
  crowded: { Icon: Dog, label: 'Crowded' },
  treats: { Icon: Bone, label: 'Treats spotted' },
  shady_spot_open: { Icon: Trees, label: 'Shady spot open' },
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function PawIcon() {
  return (
    <span aria-hidden className="text-[color:var(--color-paw)]">
      🐾
    </span>
  )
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
        <p className="text-xs text-[color:var(--color-mud)]">Loading…</p>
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
                value={selectedDogId}
                onChange={e => setSelectedDogId(e.target.value)}
                className="flex-1 rounded-xl border border-[color:var(--color-bone)] bg-[color:var(--color-cloud)] px-2 py-1.5 text-xs text-[color:var(--color-bark)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
              >
                {myDogs.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            )}
            {/* Kind picker */}
            <select
              value={selectedKind}
              onChange={e => setSelectedKind(e.target.value)}
              className="flex-1 rounded-xl border border-[color:var(--color-bone)] bg-[color:var(--color-cloud)] px-2 py-1.5 text-xs text-[color:var(--color-bark)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
            >
              {Object.entries(REPORT_KINDS).map(([val, { label }]) => (
                <option key={val} value={val}>{label}</option>
              ))}
            </select>
          </div>
          <input
            type="text"
            value={note}
            onChange={e => setNote(e.target.value.slice(0, 200))}
            placeholder="Note (optional, 200 chars)"
            className="w-full rounded-xl border border-[color:var(--color-bone)] bg-[color:var(--color-cloud)] px-3 py-1.5 text-xs text-[color:var(--color-bark)] placeholder:text-[color:var(--color-mud)]/50 focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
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
          <Link to="/signin" className="underline text-[color:var(--color-paw)]">Sign in</Link>{' '}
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
        <p className="text-xs text-[color:var(--color-mud)]">Loading…</p>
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
                    className="shrink-0 text-[10px] font-semibold text-[color:var(--color-mud)] border border-[color:var(--color-bone)] rounded-full px-2 py-0.5 hover:bg-[color:var(--color-cloud)] transition-colors disabled:opacity-50"
                  >
                    {departing === c.id ? '…' : 'Leave 🐾'}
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
            value={etaLabel}
            onChange={e => setEtaLabel(e.target.value)}
            className="w-full rounded-xl border border-[color:var(--color-bone)] bg-[color:var(--color-cloud)] px-3 py-1.5 text-xs text-[color:var(--color-bark)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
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
            value={vibeNote}
            onChange={e => setVibeNote(e.target.value.slice(0, 140))}
            placeholder="Vibe note (optional, 140 chars)"
            className="w-full rounded-xl border border-[color:var(--color-bone)] bg-[color:var(--color-cloud)] px-3 py-1.5 text-xs text-[color:var(--color-bark)] placeholder:text-[color:var(--color-mud)]/50 focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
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
          <Link to="/signin" className="underline text-[color:var(--color-paw)]">
            Sign in
          </Link>{' '}
          to check in.
        </p>
      )}
    </div>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

function ParksPage() {
  const [parks, setParks] = useState<Park[]>([])
  const [loading, setLoading] = useState(true)
  const [authed, setAuthed] = useState<boolean | null>(null)
  const [myDogs, setMyDogs] = useState<Dog[]>([])

  // Add-park form state
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [rateLimited, setRateLimited] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)

  // Per-park expanded state
  const [expandedParkId, setExpandedParkId] = useState<string | null>(null)

  useEffect(() => {
    // Load parks
    fetch('/api/parks')
      .then(r => r.json() as Promise<Park[]>)
      .then(setParks)
      .catch(() => {})
      .finally(() => setLoading(false))

    // Check session (best-effort)
    fetch('/api/auth/get-session')
      .then(r => r.json() as Promise<{ user?: unknown } | null>)
      .then(d => {
        const isAuthed = !!(d && d.user)
        setAuthed(isAuthed)
        if (isAuthed) {
          // Load my dogs for check-in form
          fetch('/api/dogs')
            .then(r => r.json() as Promise<Dog[]>)
            .then(setMyDogs)
            .catch(() => {})
        }
      })
      .catch(() => setAuthed(false))
  }, [])

  async function handleAddPark(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSubmitting(true)
    setFormError(null)
    const fd = new FormData(e.currentTarget)
    const body = {
      name: (fd.get('name') as string).trim(),
      addressText: (fd.get('addressText') as string).trim(),
      notes: (fd.get('notes') as string | null)?.trim() || undefined,
    }
    try {
      const res = await fetch('/api/parks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (res.status === 429) {
        setRateLimited(true)
        return
      }
      if (!res.ok) {
        const err = await res.json() as { error: unknown }
        setFormError(typeof err.error === 'string' ? err.error : 'Failed to add park.')
        return
      }
      const park = await res.json() as Park
      setParks(prev => [...prev, park].sort((a, b) => a.name.localeCompare(b.name)))
      setShowForm(false)
      ;(e.target as HTMLFormElement).reset()
    } catch {
      setFormError('Network error. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  function togglePark(parkId: string) {
    setExpandedParkId(prev => (prev === parkId ? null : parkId))
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
      {/* Header */}
      <div className="flex items-start justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-display font-extrabold text-[color:var(--color-bark)] flex items-center gap-2">
            <PawIcon /> Parks
          </h1>
          <p className="text-sm text-[color:var(--color-mud)] mt-1">
            Community-curated dog parks. One new park per 7 days per member.
          </p>
        </div>
        {authed === true && !showForm && (
          <button
            onClick={() => { setShowForm(true); setTimeout(() => nameRef.current?.focus(), 50) }}
            className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            + Add park
          </button>
        )}
        {authed === false && (
          <Link
            to="/signin"
            className="shrink-0 text-xs text-[color:var(--color-paw)] underline"
          >
            Sign in to add
          </Link>
        )}
      </div>

      {/* Add-park form */}
      {showForm && (
        <div className="bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-2xl p-6 mb-8">
          <h2 className="font-display font-bold text-[color:var(--color-bark)] mb-4">
            Add a park
          </h2>
          {rateLimited && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-4 text-sm text-amber-800">
              You've already added a park this week. Come back in 7 days to add another.
            </div>
          )}
          {!rateLimited && (
            <form onSubmit={handleAddPark} className="space-y-4">
              <div>
                <label
                  htmlFor="park-name"
                  className="block text-xs font-semibold text-[color:var(--color-mud)] mb-1"
                >
                  Park name <span className="text-red-400">*</span>
                </label>
                <input
                  ref={nameRef}
                  id="park-name"
                  name="name"
                  required
                  maxLength={120}
                  placeholder="Riverside Dog Park"
                  className="w-full rounded-xl border border-[color:var(--color-bone)] bg-[color:var(--color-cloud)] px-3 py-2 text-sm text-[color:var(--color-bark)] placeholder:text-[color:var(--color-mud)]/50 focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
                />
              </div>
              <div>
                <label
                  htmlFor="park-address"
                  className="block text-xs font-semibold text-[color:var(--color-mud)] mb-1"
                >
                  Address <span className="text-red-400">*</span>
                </label>
                <input
                  id="park-address"
                  name="addressText"
                  required
                  maxLength={300}
                  placeholder="123 Park Blvd, Anytown, TX 78701"
                  className="w-full rounded-xl border border-[color:var(--color-bone)] bg-[color:var(--color-cloud)] px-3 py-2 text-sm text-[color:var(--color-bark)] placeholder:text-[color:var(--color-mud)]/50 focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
                />
              </div>
              <div>
                <label
                  htmlFor="park-notes"
                  className="block text-xs font-semibold text-[color:var(--color-mud)] mb-1"
                >
                  Notes <span className="text-[color:var(--color-mud)]/50 font-normal">(optional)</span>
                </label>
                <textarea
                  id="park-notes"
                  name="notes"
                  maxLength={500}
                  rows={2}
                  placeholder="Off-leash area, water fountains, shade trees…"
                  className="w-full rounded-xl border border-[color:var(--color-bone)] bg-[color:var(--color-cloud)] px-3 py-2 text-sm text-[color:var(--color-bark)] placeholder:text-[color:var(--color-mud)]/50 focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30 resize-none"
                />
              </div>
              {formError && (
                <p className="text-xs text-red-500">{formError}</p>
              )}
              <div className="flex gap-3 pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  {submitting ? 'Adding…' : 'Add park'}
                </button>
                <button
                  type="button"
                  onClick={() => { setShowForm(false); setFormError(null); setRateLimited(false) }}
                  className="px-5 py-2 rounded-full border border-[color:var(--color-bone)] text-xs font-semibold text-[color:var(--color-mud)] hover:bg-[color:var(--color-cloud)] transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Park list */}
      {loading ? (
        <div className="text-center py-16 text-[color:var(--color-mud)] text-sm">Loading…</div>
      ) : parks.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-sm text-[color:var(--color-mud)]">No parks yet. Add the first one!</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {parks.map(park => {
            const isExpanded = expandedParkId === park.id
            return (
              <li
                key={park.id}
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
                          🐾 {park.active_dog_count} here now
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
                    onClick={() => togglePark(park.id)}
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
                      authed={authed === true}
                      myDogs={myDogs}
                    />
                    <ReportsPanel
                      park={park}
                      authed={authed === true}
                      myDogs={myDogs}
                    />
                  </>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
