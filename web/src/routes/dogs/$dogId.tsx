// /dogs/:dogId — Public dog profile (FR4) + bark-board posts (FR10 + FR17)
// Social attribution is by dog only — no user name or email on this page.
// FR17 adds: social counts (woof/yip/rebark), locked-rebark cards, @mention text.

import { createFileRoute, Link, Outlet } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { DogSilhouette } from '~/components/icons'
import { LoadingState } from '~/components/ui'
import type { PublicDog } from '~/components/dogs/types'
import { BarkboardSection } from '~/components/dogs/BarkboardSection'
import { CheckinHistorySection } from '~/components/dogs/CheckinHistorySection'
import { AchievementsSection } from '~/components/dogs/AchievementsSection'
import { BarkBuddySection } from '~/components/dogs/BarkBuddySection'

function DogProfileError() {
  return (
    <div className="max-w-lg mx-auto px-4 py-24 text-center">
      <p className="text-4xl mb-4" aria-hidden>🐾</p>
      <h1 className="text-2xl font-display font-extrabold text-[color:var(--color-bark)] mb-2">
        Couldn&rsquo;t load profile
      </h1>
      <p className="text-sm text-[color:var(--color-mud)] mb-6">
        Something went wrong fetching this dog&rsquo;s profile. Try refreshing.
      </p>
      <Link to="/" className="text-[color:var(--color-paw)] underline text-sm">
        Back to barkboard
      </Link>
    </div>
  )
}

export const Route = createFileRoute('/dogs/$dogId')({
  head: () => ({ meta: [{ title: 'barkboard.club' }] }),
  component: DogProfilePage,
  errorComponent: DogProfileError,
})

// ─── Page ────────────────────────────────────────────────────────────────────

function DogProfilePage() {
  const { dogId } = Route.useParams()
  const { initialUser } = Route.useRouteContext()
  const [dog, setDog] = useState<PublicDog | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [isOwner, setIsOwner] = useState(false)
  const [viewerDogId, setViewerDogId] = useState<string | null>(null)

  // Dynamic document title: update once dog name is loaded
  useEffect(() => {
    if (dog?.name) {
      document.title = `${dog.name} — barkboard.club`
      return () => { document.title = 'barkboard.club' }
    }
  }, [dog?.name])

  useEffect(() => {
    fetch(`/api/dogs/${dogId}`)
      .then(res => {
        if (res.status === 404) { setNotFound(true); return null }
        if (!res.ok) { setNotFound(true); return null }
        return res.json() as Promise<PublicDog>
      })
      .then(data => { if (data) setDog(data) })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false))

    // Check if viewer owns this dog (best-effort, non-blocking) — skip session call; auth known from context
    if (initialUser) {
      fetch('/api/dogs')
        .then(r => r.json() as Promise<{ id: string }[]>)
        .then(dogs => {
          setIsOwner(dogs.some(d => d.id === dogId))
          if (dogs.length > 0) setViewerDogId(dogs[0].id)
        })
        .catch(() => {})
    }
  }, [dogId])

  if (loading) {
    return <LoadingState />
  }

  if (notFound || !dog) {
    return (
      <div className="max-w-lg mx-auto px-4 py-24 text-center">
        <p className="text-4xl mb-4" aria-hidden>🐾</p>
        <h1 className="text-2xl font-display font-extrabold text-[color:var(--color-bark)] mb-2">
          Dog not found
        </h1>
        <p className="text-sm text-[color:var(--color-mud)] mb-6">
          This dog may have been archived or the link is incorrect.
        </p>
        <Link to="/" className="text-[color:var(--color-paw)] underline text-sm">
          Back to barkboard
        </Link>
      </div>
    )
  }

  const memberSince = new Date(dog.created_at).getFullYear()

  return (
    <>
      {/* Sticky back-nav — stays visible when scrolling deep profile content.
           top-16 (64px) clears the root sticky header (~65px incl. padding + border). */}
      <div className="sticky top-16 z-40 border-b border-[color:var(--color-bone)] bg-[color:var(--color-cloud)]/95 backdrop-blur-sm">
        <div className="max-w-lg mx-auto px-4 sm:px-6 py-2.5">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm text-[color:var(--color-mud)] hover:text-[color:var(--color-bark)] transition-colors"
          >
            <ArrowLeft size={14} /> barkboard
          </Link>
        </div>
      </div>

    <div className="max-w-lg mx-auto px-4 sm:px-6 py-8">

      {/* Profile card */}
      <div className="bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-2xl overflow-hidden">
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

        {/* Footer CTA (non-owners only) */}
        {!isOwner && (
          <div className="border-t border-[color:var(--color-bone)] px-6 py-4 text-center">
            <p className="text-xs text-[color:var(--color-mud)] mb-3">
              Want to sniff {dog.name}? Get your dog on barkboard.
            </p>
            <Link
              to="/signin"
              search={{ redirect: undefined }}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              Join barkboard
            </Link>
          </div>
        )}
      </div>

      {/* Bark-board posts */}
      <BarkboardSection dog={dog} isOwner={isOwner} viewerDogId={viewerDogId} />

      {/* Recent check-in history with verified badge (FR18) — owner only */}
      {isOwner && <CheckinHistorySection dogId={dogId} />}

      {/* Recent achievements (FR19) — visible to all */}
      <AchievementsSection dogId={dogId} />

      {/* Bark buddies (FR16) — owner only */}
      {isOwner && <BarkBuddySection dog={dog} />}

      <Outlet />
    </div>
    </>
  )
}
