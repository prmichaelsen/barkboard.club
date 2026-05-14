// ReportsPanel — park condition reports list + submit form
// Extracted from routes/parks/index.tsx (behavior-preserving)

import { useEffect, useState } from 'react'
import React from 'react'
import { ThumbsUp, TriangleAlert } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { LoadingState } from '~/components/ui'
import type { Park, ParkDog, Report } from './types'
import { REPORT_KINDS } from './types'

function formatTimeRemaining(expiresAt: number): string {
  const ms = expiresAt - Date.now()
  if (ms <= 0) return 'expired'
  const mins = Math.floor(ms / 60_000)
  if (mins < 60) return `${mins}m left`
  const hrs = Math.floor(mins / 60)
  const rem = mins % 60
  return rem > 0 ? `${hrs}h ${rem}m left` : `${hrs}h left`
}

export interface ReportsPanelProps {
  park: Park
  authed: boolean
  myDogs: ParkDog[]
}

export function ReportsPanel({ park, authed, myDogs }: ReportsPanelProps) {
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
                    <span className="text-[color:var(--color-mud)] italic"> &middot; {r.note}</span>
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
