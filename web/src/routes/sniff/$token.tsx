// /sniff/:token — Invite link landing page (FR6 + FR7)
// Resolves an invite token to a dog's public profile.
// Not logged in → CTA to join barkboard.
// Logged in → dog picker; POST /api/sniff/:token to create mutual sniff edge (FR7).

import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Check } from 'lucide-react'
import { DogSilhouette } from '~/components/icons'
import { LoadingState } from '~/components/ui'
import { getSniffData } from '~/lib/sniff/get-sniff-data.server-fn'
import type { SniffPageData } from '~/lib/sniff/get-sniff-data.server-fn'

export const Route = createFileRoute('/sniff/$token')({
  head: () => ({ meta: [{ title: 'Sniff request — barkboard.club' }] }),
  // SSR: call plain fn directly (avoid Worker HTTP loop via /_server)
  // CSR: call wrapper which generates the HTTP POST RPC
  loader: async ({ params }): Promise<SniffPageData> => {
    const data = import.meta.env.SSR
      ? await (await import('~/lib/sniff/get-sniff-data.server-impl.server')).getSniffDataFn(params.token)
      : await getSniffData({ data: { token: params.token } })
    return data
  },
  component: SniffPage,
})

// ─── Types ───────────────────────────────────────────────────────────────────

interface PublicDog {
  id: string
  name: string
  breed: string | null
  age_years: number | null
  bio: string | null
  favorite_toy: string | null
  favorite_activity: string | null
  photo_url: string | null
  created_at: number
}

interface UserDog {
  id: string
  name: string
  alreadySniffed: boolean
}

interface SniffStatus {
  dogs: UserDog[]
  targetDogId: string
}

// ─── Page ────────────────────────────────────────────────────────────────────

function SniffPage() {
  const { token } = Route.useParams()
  const loaderData = Route.useLoaderData()
  const [dog] = useState<PublicDog | null>(loaderData.dog as unknown as PublicDog | null)
  const [notFound] = useState(loaderData.notFound)
  const [authed] = useState<boolean | null>(loaderData.authed)

  // Sniff state (logged-in users)
  const [sniffStatus, setSniffStatus] = useState<SniffStatus | null>(
    loaderData.sniffStatus as unknown as SniffStatus | null
  )
  const initialUnsniffed = loaderData.sniffStatus?.dogs.find(d => !d.alreadySniffed)
  const [selectedDogId, setSelectedDogId] = useState<string | null>(initialUnsniffed?.id ?? null)
  const [sniffing, setSniffing] = useState(false)
  const [sniffDone, setSniffDone] = useState<string | null>(null) // dog name that just sniffed
  const [sniffError, setSniffError] = useState<string | null>(null)

  async function handleSniff() {
    if (!selectedDogId) return
    setSniffing(true)
    setSniffError(null)
    try {
      const res = await fetch(`/api/sniff/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ dogId: selectedDogId }),
      })
      if (!res.ok) {
        const err = await res.json() as { error?: string }
        setSniffError(err.error ?? 'Something went wrong.')
        return
      }
      const dogName = sniffStatus?.dogs.find(d => d.id === selectedDogId)?.name ?? 'Your dog'
      setSniffDone(dogName)
      // Update status
      setSniffStatus(prev => prev ? {
        ...prev,
        dogs: prev.dogs.map(d => d.id === selectedDogId ? { ...d, alreadySniffed: true } : d),
      } : prev)
    } catch {
      setSniffError('Network error. Try again.')
    } finally {
      setSniffing(false)
    }
  }

  if (notFound || !dog) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <p className="text-4xl mb-4" aria-hidden>🐾</p>
        <h1 className="text-2xl font-display font-extrabold text-[color:var(--color-bark)] mb-2">
          Invite not found
        </h1>
        <p className="text-sm text-[color:var(--color-mud)] mb-6">
          This invite link may be expired or incorrect.
        </p>
        <Link to="/" className="text-[color:var(--color-paw)] underline text-sm">
          Back to barkboard
        </Link>
      </div>
    )
  }

  const memberSince = new Date(dog.created_at).getFullYear()

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-12">
      {/* Banner */}
      <div className="text-center mb-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-[color:var(--color-mud)] opacity-60">
          You've been invited to sniff
        </p>
      </div>

      {/* Profile card */}
      <div className="bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-2xl overflow-hidden mb-6">
        {/* Avatar header */}
        <div className="bg-[color:var(--color-cloud)] px-6 py-8 flex flex-col items-center gap-4">
          <div className="w-24 h-24 rounded-full bg-[color:var(--color-bone)] border-4 border-white shadow flex items-center justify-center overflow-hidden">
            {dog.photo_url
              ? <img src={dog.photo_url} alt={dog.name} className="w-full h-full object-cover" />
              : <DogSilhouette size={48} aria-hidden />}
          </div>
          <div className="text-center">
            <h1 className="text-3xl font-display font-extrabold text-[color:var(--color-bark)]">
              {dog.name}
            </h1>
            {(dog.breed || dog.age_years != null) && (
              <p className="text-sm text-[color:var(--color-mud)] mt-1">
                {[dog.breed, dog.age_years != null ? `${dog.age_years}y` : null]
                  .filter(Boolean).join(' · ')}
              </p>
            )}
            <p className="text-xs text-[color:var(--color-mud)] opacity-60 mt-1">
              on barkboard since {memberSince}
            </p>
          </div>
        </div>

        {/* Bio + fun facts */}
        <div className="px-6 py-6 space-y-5">
          {dog.bio && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[color:var(--color-mud)] opacity-60 mb-1">
                About
              </p>
              <p className="text-sm text-[color:var(--color-bark)] leading-relaxed">{dog.bio}</p>
            </div>
          )}

          {(dog.favorite_toy || dog.favorite_activity) && (
            <div className="space-y-2">
              {dog.favorite_toy && (
                <p className="text-sm italic text-[color:var(--color-bark)] leading-relaxed">
                  "{dog.favorite_toy}"
                </p>
              )}
              {dog.favorite_activity && (
                <p className="text-sm italic text-[color:var(--color-bark)] leading-relaxed">
                  "{dog.favorite_activity}"
                </p>
              )}
            </div>
          )}
        </div>

        {/* CTA footer */}
        <div className="border-t border-[color:var(--color-bone)] px-6 py-5 bg-[color:var(--color-cloud)]">
          {/* Not logged in */}
          {authed === false && (
            <div className="text-center">
              <p className="text-sm font-semibold text-[color:var(--color-bark)] mb-1">
                Want to sniff back?
              </p>
              <p className="text-xs text-[color:var(--color-mud)] mb-4">
                Get your dog on barkboard and connect with {dog.name} at the park.
              </p>
              <Link
                to="/signin"
                search={{ redirect: undefined }}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-[color:var(--color-paw)] text-white text-sm font-semibold hover:opacity-90 transition-opacity"
              >
                Join barkboard
              </Link>
            </div>
          )}

          {/* Loading auth */}
          {authed === null && (
            <LoadingState size="sm" />
          )}

          {/* Logged in — sniff picker */}
          {authed === true && sniffStatus && (
            <div>
              {sniffDone ? (
                <div className="text-center">
                  <p className="text-2xl mb-2" aria-hidden>🐾🐾</p>
                  <p className="text-sm font-bold text-[color:var(--color-bark)]">
                    {sniffDone} and {dog.name} are now sniff friends!
                  </p>
                  <Link
                    to="/parks"
                    className="inline-block mt-4 text-xs text-[color:var(--color-paw)] underline"
                  >
                    Find a park to meet up →
                  </Link>
                </div>
              ) : sniffStatus.dogs.length === 0 ? (
                <div className="text-center">
                  <p className="text-sm text-[color:var(--color-mud)]">
                    Add a dog to your profile first before sniffing!
                  </p>
                  <Link
                    to="/me/dogs"
                    className="inline-block mt-3 text-xs text-[color:var(--color-paw)] underline"
                  >
                    Add a dog →
                  </Link>
                </div>
              ) : (
                <div>
                  <p className="text-sm font-semibold text-[color:var(--color-bark)] mb-3">
                    Which dog wants to sniff {dog.name}?
                  </p>
                  <div className="space-y-2 mb-4">
                    {sniffStatus.dogs.map(d => (
                      <label
                        key={d.id}
                        className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                          d.alreadySniffed
                            ? 'border-[color:var(--color-bone)] opacity-50 cursor-not-allowed'
                            : selectedDogId === d.id
                              ? 'border-[color:var(--color-paw)] bg-[color:var(--color-paw)]/5'
                              : 'border-[color:var(--color-bone)] bg-[color:var(--color-cloud)] hover:border-[color:var(--color-paw)]/50'
                        }`}
                      >
                        <input
                          type="radio"
                          name="sniff-dog"
                          value={d.id}
                          disabled={d.alreadySniffed}
                          checked={selectedDogId === d.id}
                          onChange={() => setSelectedDogId(d.id)}
                          className="accent-[color:var(--color-paw)]"
                        />
                        <span className="text-sm font-medium text-[color:var(--color-bark)]">
                          {d.name}
                          {d.alreadySniffed && (
                            <span className="ml-2 text-xs text-[color:var(--color-mud)] font-normal">
                              (already sniffed<Check size={10} className="inline ml-0.5" />)
                            </span>
                          )}
                        </span>
                      </label>
                    ))}
                  </div>
                  {sniffError && (
                    <p className="text-xs text-red-500 mb-3">{sniffError}</p>
                  )}
                  <button
                    onClick={handleSniff}
                    disabled={!selectedDogId || sniffing}
                    className="w-full py-2.5 rounded-full bg-[color:var(--color-paw)] text-white text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    {sniffing ? 'Sniffing…' : `Sniff ${dog.name}!`}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
