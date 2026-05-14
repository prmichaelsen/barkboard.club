// CheckinPanel — active check-ins list + check-in/depart form
// Extracted from routes/parks/index.tsx (behavior-preserving)

import { useEffect, useState } from 'react'
import React from 'react'
import { Link } from '@tanstack/react-router'
import { LoadingState } from '~/components/ui'
import type { Park, ParkDog, ActiveCheckin } from './types'
import { ETA_LABELS } from './types'

export interface CheckinPanelProps {
  park: Park
  authed: boolean
  myDogs: ParkDog[]
}

export function CheckinPanel({ park, authed, myDogs }: CheckinPanelProps) {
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
                    <span className="text-[color:var(--color-mud)] italic"> &middot; {c.vibeNote}</span>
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
