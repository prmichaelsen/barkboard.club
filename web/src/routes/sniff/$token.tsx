// /sniff/:token — Invite link landing page (FR6)
// Resolves an invite token to a dog's public profile.
// Visitors see the dog and a CTA to join barkboard.

import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

export const Route = createFileRoute('/sniff/$token')({
  component: SniffPage,
})

// ─── Types ───────────────────────────────────────────────────────────────────

interface PublicDog {
  id: string
  name: string
  breed: string | null
  age_years: number | null
  bio: string | null
  favorite_stick: string | null
  nemesis: string | null
  photo_url: string | null
  created_at: number
}

// ─── Page ────────────────────────────────────────────────────────────────────

function SniffPage() {
  const { token } = Route.useParams()
  const [dog, setDog] = useState<PublicDog | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    fetch(`/api/invites/${token}`)
      .then(res => {
        if (res.status === 404) { setNotFound(true); return null }
        return res.json() as Promise<PublicDog>
      })
      .then(data => { if (data) setDog(data) })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false))
  }, [token])

  if (loading) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center text-[color:var(--color-mud)]">
        Loading…
      </div>
    )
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
      {/* Sniff banner */}
      <div className="text-center mb-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-[color:var(--color-mud)] opacity-60">
          🐾 You've been invited to sniff
        </p>
      </div>

      {/* Profile card */}
      <div className="bg-white border border-[color:var(--color-bone)] rounded-2xl overflow-hidden">
        {/* Avatar header */}
        <div className="bg-[color:var(--color-cloud)] px-6 py-8 flex flex-col items-center gap-4">
          <div className="w-24 h-24 rounded-full bg-[color:var(--color-bone)] border-4 border-white shadow flex items-center justify-center overflow-hidden">
            {dog.photo_url
              ? <img src={dog.photo_url} alt={dog.name} className="w-full h-full object-cover" />
              : <span className="text-5xl" aria-hidden>🐶</span>}
          </div>
          <div className="text-center">
            <h1 className="text-3xl font-display font-extrabold text-[color:var(--color-bark)]">
              {dog.name}
            </h1>
            {(dog.breed || dog.age_years != null) && (
              <p className="text-sm text-[color:var(--color-mud)] mt-1">
                {[dog.breed, dog.age_years != null ? `${dog.age_years}y` : null]
                  .filter(Boolean)
                  .join(' · ')}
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
              <p className="text-sm text-[color:var(--color-bark)] leading-relaxed">
                {dog.bio}
              </p>
            </div>
          )}

          {(dog.favorite_stick || dog.nemesis) && (
            <div className="grid grid-cols-2 gap-4">
              {dog.favorite_stick && (
                <div className="bg-[color:var(--color-cloud)] rounded-xl p-4">
                  <p className="text-lg mb-1" aria-hidden>🪵</p>
                  <p className="text-xs font-semibold text-[color:var(--color-mud)] opacity-60 mb-0.5">
                    Favorite stick
                  </p>
                  <p className="text-sm font-medium text-[color:var(--color-bark)]">
                    {dog.favorite_stick}
                  </p>
                </div>
              )}
              {dog.nemesis && (
                <div className="bg-[color:var(--color-cloud)] rounded-xl p-4">
                  <p className="text-lg mb-1" aria-hidden>😤</p>
                  <p className="text-xs font-semibold text-[color:var(--color-mud)] opacity-60 mb-0.5">
                    Nemesis
                  </p>
                  <p className="text-sm font-medium text-[color:var(--color-bark)]">
                    {dog.nemesis}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* CTA footer */}
        <div className="border-t border-[color:var(--color-bone)] px-6 py-5 text-center bg-[color:var(--color-cloud)]">
          <p className="text-sm font-semibold text-[color:var(--color-bark)] mb-1">
            Want to sniff back?
          </p>
          <p className="text-xs text-[color:var(--color-mud)] mb-4">
            Get your dog on barkboard and connect with {dog.name} at the park.
          </p>
          <Link
            to="/signin"
            className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-[color:var(--color-paw)] text-white text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            🐾 Join barkboard
          </Link>
        </div>
      </div>
    </div>
  )
}
