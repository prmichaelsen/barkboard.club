// /check-in — dedicated check-in page (FR8)
// Auth required to check in; public view shows active dogs at selected park.

import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import {
  ETA_CHIP_LABELS,
  confirmHereNow,
  confirmHereNowNoBuddies,
  confirmOnTheWay,
  confirmOnTheWayNoBuddies,
} from '~/lib/checkin/copy'

const CheckInSearchSchema = z.object({
  parkId: z.string().optional(),
})

export const Route = createFileRoute('/check-in')({
  validateSearch: CheckInSearchSchema,
  component: CheckInPage,
})

// ─── Types ────────────────────────────────────────────────────────────────────

interface Park {
  id: string
  name: string
  address_text: string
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

// ─── Page ────────────────────────────────────────────────────────────────────

function CheckInPage() {
  const { parkId: initialParkId } = Route.useSearch()
  const [authed, setAuthed] = useState<boolean | null>(null)
  const [parks, setParks] = useState<Park[]>([])
  const [myDogs, setMyDogs] = useState<Dog[]>([])
  const [selectedParkId, setSelectedParkId] = useState<string>(initialParkId ?? '')
  const [checkins, setCheckins] = useState<ActiveCheckin[] | null>(null)
  const [loadingCheckins, setLoadingCheckins] = useState(false)
  const [selectedDogIds, setSelectedDogIds] = useState<string[]>([])
  const [vibeNote, setVibeNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [confirmMsg, setConfirmMsg] = useState<string | null>(null)
  const [departing, setDeparting] = useState<string | null>(null)
  // FR18: geolocation verification opt-in
  const [verifyLocation, setVerifyLocation] = useState(false)
  const [geoStatus, setGeoStatus] = useState<'idle' | 'requesting' | 'granted' | 'denied'>('idle')

  // ── Bootstrap: session + parks ──────────────────────────────────────────────
  useEffect(() => {
    fetch('/api/auth/get-session')
      .then(r => r.json() as Promise<{ user?: unknown } | null>)
      .then(d => {
        const isAuthed = !!(d && d.user)
        setAuthed(isAuthed)
        if (isAuthed) {
          fetch('/api/dogs')
            .then(r => r.json() as Promise<Dog[]>)
            .then(setMyDogs)
            .catch(() => {})
        }
      })
      .catch(() => setAuthed(false))

    fetch('/api/parks')
      .then(r => r.json() as Promise<Park[]>)
      .then(setParks)
      .catch(() => {})
  }, [])

  // ── Load check-ins when park changes ─────────────────────────────────────────
  useEffect(() => {
    if (!selectedParkId) {
      setCheckins(null)
      return
    }
    setLoadingCheckins(true)
    fetch(`/api/parks/${selectedParkId}/checkins`)
      .then(r => r.json() as Promise<ActiveCheckin[]>)
      .then(setCheckins)
      .catch(() => setCheckins([]))
      .finally(() => setLoadingCheckins(false))
  }, [selectedParkId])

  // ── Derived state ─────────────────────────────────────────────────────────────
  const myCheckedInDogIds = new Set(
    checkins ? checkins.filter(c => myDogs.some(d => d.id === c.dogId)).map(c => c.dogId) : [],
  )
  const myActiveCheckins = checkins
    ? checkins.filter(c => myDogs.some(d => d.id === c.dogId))
    : []
  const availableDogsToCheckIn = myDogs.filter(d => !myCheckedInDogIds.has(d.id))

  function toggleDog(dogId: string) {
    setSelectedDogIds(prev =>
      prev.includes(dogId) ? prev.filter(id => id !== dogId) : [...prev, dogId],
    )
  }

  // ── Check in ─────────────────────────────────────────────────────────────────
  // Called directly by each ETA chip — eta is the selected label value.
  async function handleCheckin(eta: string) {
    if (selectedDogIds.length === 0 || !selectedParkId) return
    setSubmitting(true)
    setSubmitError(null)
    setConfirmMsg(null)

    // FR18: optionally collect geolocation before submit (never blocks check-in)
    let reportedLat: number | undefined
    let reportedLng: number | undefined
    if (verifyLocation && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      setGeoStatus('requesting')
      try {
        const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            timeout: 8_000,
            maximumAge: 60_000,
          })
        })
        reportedLat = pos.coords.latitude
        reportedLng = pos.coords.longitude
        setGeoStatus('granted')
      } catch {
        // User denied or API error — proceed without verification, never block
        setGeoStatus('denied')
      }
    }

    try {
      const res = await fetch('/api/checkins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parkId: selectedParkId,
          dogIds: selectedDogIds,
          etaLabel: eta,
          vibeNote: vibeNote.trim() || undefined,
          ...(reportedLat != null && reportedLng != null
            ? { reportedLat, reportedLng }
            : {}),
        }),
      })
      if (!res.ok) {
        const err = await res.json() as { error: unknown }
        setSubmitError(typeof err.error === 'string' ? err.error : 'Check-in failed.')
        return
      }
      const updated = await fetch(`/api/parks/${selectedParkId}/checkins`).then(
        r => r.json() as Promise<ActiveCheckin[]>,
      )
      setCheckins(updated)

      // Post-action confirmation — pick copy by ETA and buddy presence
      const hasBuddies = updated.some(c => !myDogs.some(d => d.id === c.dogId))
      const dogName = myDogs.find(d => d.id === selectedDogIds[0])?.name ?? 'Your dog'
      const park = parks.find(p => p.id === selectedParkId)
      const parkName = park?.name ?? 'the park'
      const msg = eta === 'here_now'
        ? (hasBuddies ? confirmHereNow(dogName, parkName) : confirmHereNowNoBuddies(dogName, parkName))
        : (hasBuddies ? confirmOnTheWay(dogName, parkName) : confirmOnTheWayNoBuddies(dogName, parkName))
      setConfirmMsg(msg)

      setSelectedDogIds([])
      setVibeNote('')
      setVerifyLocation(false)
      setGeoStatus('idle')
    } catch {
      setSubmitError('Network error. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  // ── Depart ───────────────────────────────────────────────────────────────────
  async function handleDepart(checkinId: string) {
    setDeparting(checkinId)
    try {
      await fetch(`/api/checkins/${checkinId}/depart`, { method: 'POST' })
      const updated = await fetch(`/api/parks/${selectedParkId}/checkins`).then(
        r => r.json() as Promise<ActiveCheckin[]>,
      )
      setCheckins(updated)
    } catch {
      // Silent fail — stale checkin will expire
    } finally {
      setDeparting(null)
    }
  }

  // ── Unauthenticated gate ──────────────────────────────────────────────────────
  if (authed === false) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <p className="text-5xl mb-5" aria-hidden>🐾</p>
        <h1 className="text-3xl font-display font-extrabold text-[color:var(--color-bark)] mb-3">
          Check in at the park
        </h1>
        <p className="text-[color:var(--color-mud)] mb-8">
          Sign in to check in your dogs and see who&rsquo;s at the park right now.
        </p>
        <Link
          to="/signin"
          search={{ redirect: undefined }}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[color:var(--color-paw)] text-white font-semibold hover:opacity-90 transition-opacity"
        >
          Sign in
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-12">
      <h1 className="text-3xl font-display font-extrabold text-[color:var(--color-bark)] mb-6">
        Check in
      </h1>

      {/* Park selector */}
      <div className="mb-5">
        <label
          htmlFor="park-select"
          className="block text-xs font-semibold text-[color:var(--color-mud)] uppercase tracking-wide mb-1.5"
        >
          Park
        </label>
        <select
          id="park-select"
          value={selectedParkId}
          onChange={e => {
            setSelectedParkId(e.target.value)
            setSelectedDogIds([])
            setSubmitError(null)
          }}
          className="w-full rounded-xl border border-[color:var(--color-bone)] bg-[color:var(--color-cloud)] px-3 py-2 text-sm text-[color:var(--color-bark)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
        >
          <option value="">Select a park…</option>
          {parks.map(p => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.active_dog_count > 0 ? ` (${p.active_dog_count})` : ''}
            </option>
          ))}
        </select>
      </div>

      {selectedParkId && (
        <>
          {/* Active check-ins at park */}
          <div className="mb-6">
            <p className="text-[10px] font-semibold text-[color:var(--color-mud)] uppercase tracking-wide mb-2">
              At the park now
            </p>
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
                          — {ETA_CHIP_LABELS[c.etaLabel] ?? c.etaLabel}
                        </span>
                        {c.vibeNote && (
                          <span className="text-[color:var(--color-mud)] italic">
                            {' '}
                            · {c.vibeNote}
                          </span>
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
              <p className="text-xs text-[color:var(--color-mud)] italic">
                No dogs here right now. Be first!
              </p>
            )}
          </div>

          {/* No dogs on profile yet */}
          {authed && myDogs.length === 0 && (
            <p className="text-xs text-[color:var(--color-mud)] italic">
              <Link to="/me/dogs" className="underline text-[color:var(--color-paw)]">
                Add a dog
              </Link>{' '}
              to your profile to check in.
            </p>
          )}

          {/* All dogs already checked in */}
          {authed && myDogs.length > 0 && myActiveCheckins.length > 0 && availableDogsToCheckIn.length === 0 && (
            <p className="text-xs text-[color:var(--color-mud)] italic border-t border-[color:var(--color-bone)] pt-3">
              All your dogs are already checked in. Hit &ldquo;Leave&rdquo; above when you head out.
            </p>
          )}

          {/* Check-in panel */}
          {authed && availableDogsToCheckIn.length > 0 && (
            <div className="space-y-3 border-t border-[color:var(--color-bone)] pt-4">
              <p className="text-[10px] font-semibold text-[color:var(--color-mud)] uppercase tracking-wide">
                Coming with
              </p>

              {/* Dog picker pills */}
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

              {/* Vibe note */}
              <input
                type="text"
                aria-label="Vibe note (optional)"
                value={vibeNote}
                onChange={e => setVibeNote(e.target.value.slice(0, 140))}
                placeholder="Vibe note (optional, 140 chars)"
                className="w-full rounded-xl border border-[color:var(--color-bone)] bg-[color:var(--color-cloud)] px-3 py-1.5 text-xs text-[color:var(--color-bark)] placeholder:text-[color:var(--color-mud)]/50 focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
              />

              {/* FR18: verify location opt-in */}
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={verifyLocation}
                  onChange={e => {
                    setVerifyLocation(e.target.checked)
                    if (!e.target.checked) setGeoStatus('idle')
                  }}
                  className="w-3.5 h-3.5 accent-[color:var(--color-paw)]"
                />
                <span className="text-xs text-[color:var(--color-mud)]">
                  Verify my location
                  <span className="ml-1 opacity-60">(helps unlock achievements)</span>
                </span>
              </label>

              {/* ETA chip stack — tapping submits immediately */}
              <div>
                <p className="text-[10px] font-semibold text-[color:var(--color-mud)] uppercase tracking-wide mb-1.5">
                  When?
                </p>
                <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap">
                  {Object.entries(ETA_CHIP_LABELS).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      disabled={submitting || selectedDogIds.length === 0}
                      onClick={() => { void handleCheckin(val) }}
                      className="w-full sm:w-auto px-4 py-2 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-40 text-left sm:text-center"
                    >
                      {submitting
                        ? geoStatus === 'requesting'
                          ? 'Getting location…'
                          : 'Checking in…'
                        : label}
                    </button>
                  ))}
                </div>
                {selectedDogIds.length === 0 && (
                  <p className="text-[10px] text-[color:var(--color-mud)] opacity-60 mt-1">
                    Select a dog above to check in.
                  </p>
                )}
              </div>

              {geoStatus === 'denied' && (
                <p className="text-[10px] text-amber-600">
                  Location access denied — check-in succeeded without verification.
                </p>
              )}

              {submitError && <p className="text-[10px] text-red-500">{submitError}</p>}

              {/* Post-action confirmation */}
              {confirmMsg && (
                <p className="text-xs font-medium text-[color:var(--color-paw)] bg-[color:var(--color-paw)]/5 border border-[color:var(--color-paw)]/20 rounded-xl px-4 py-2.5">
                  {confirmMsg}
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
