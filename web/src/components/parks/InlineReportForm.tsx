// InlineReportForm — toggleable form to file a park condition report.
// Shown only when user is authed and has at least one dog.

import { FormEvent, useEffect, useState } from 'react'
import { ImageUploader } from '~/lib/upload/ImageUploader'
import type { IdleSlotProps } from '~/lib/upload/ImageUploader'

export interface MyDog {
  id: string
  name: string
  breed: string | null
  photo_url: string | null
}

const REPORT_KINDS: Record<string, string> = {
  aggressive_dog:   'Aggressive dog',
  park_ranger:      'Park ranger spotted',
  high_traffic:     'High traffic',
  crowded:          'Crowded',
  mud:              'Muddy',
  ice:              'Icy',
  excessive_heat:   'Excessive heat',
  flooded:          'Flooded',
  no_water:         'No water',
  no_fence:         'No fence',
  broken_gate:      'Broken gate',
  broken_equipment: 'Broken equipment',
  closed:           'Closed',
}

interface InlineReportFormProps {
  parkId: string
  myDogs: MyDog[]
  onReported: () => void
}

export function InlineReportForm({ parkId, myDogs, onReported }: InlineReportFormProps) {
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

  async function handleSubmit(e: FormEvent) {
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
            className="flex-1 min-w-[120px] rounded-xl border border-[color:var(--color-bone)] bg-[color:var(--color-cloud)] px-2 py-1.5 text-base text-[color:var(--color-bark)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
          >
            {myDogs.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        )}
        <select
          aria-label="Condition type"
          value={kind}
          onChange={e => setKind(e.target.value)}
          className="flex-1 min-w-[120px] rounded-xl border border-[color:var(--color-bone)] bg-[color:var(--color-cloud)] px-2 py-1.5 text-base text-[color:var(--color-bark)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
        >
          {Object.entries(REPORT_KINDS).map(([v, l]) => (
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
        className="w-full rounded-xl border border-[color:var(--color-bone)] bg-[color:var(--color-cloud)] px-3 py-1.5 text-base text-[color:var(--color-bark)] placeholder:text-[color:var(--color-mud)]/50 focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
      />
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
              <img
                src={localUrl ?? photoUrl}
                alt="Evidence"
                className="w-20 h-20 object-cover rounded-lg border border-[color:var(--color-bone)]"
              />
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
