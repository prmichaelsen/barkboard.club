// /parks — Park directory + add-a-park form (FR5)
// Public: anyone can browse parks. Auth required to add one.

import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'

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
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function PawIcon() {
  return (
    <span aria-hidden className="text-[color:var(--color-paw)]">
      🐾
    </span>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

function ParksPage() {
  const [parks, setParks] = useState<Park[]>([])
  const [loading, setLoading] = useState(true)
  const [authed, setAuthed] = useState<boolean | null>(null)

  // Add-park form state
  const [showForm, setShowForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [rateLimited, setRateLimited] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)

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
      .then(d => setAuthed(!!(d && d.user)))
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
        <div className="bg-[color:var(--color-air)] border border-[color:var(--color-bone)] rounded-2xl p-6 mb-8">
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
          <p className="text-4xl mb-4" aria-hidden>🌳</p>
          <p className="text-sm text-[color:var(--color-mud)]">No parks yet. Add the first one!</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {parks.map(park => (
            <li
              key={park.id}
              className="bg-[color:var(--color-air)] border border-[color:var(--color-bone)] rounded-2xl px-5 py-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display font-bold text-[color:var(--color-bark)] truncate">
                    {park.name}
                  </p>
                  <p className="text-xs text-[color:var(--color-mud)] mt-0.5 truncate">
                    📍 {park.address_text}
                  </p>
                  {park.notes && (
                    <p className="text-xs text-[color:var(--color-mud)] mt-1 leading-relaxed opacity-80">
                      {park.notes}
                    </p>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
