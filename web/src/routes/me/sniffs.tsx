// /me/sniffs — Share your dogs to get new sniff connections
// Auth gate: shows sign-in prompt if unauthenticated.
// For each dog: show name, photo, and a Copy link button that generates the invite URL.

import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { PrimaryRouteLayout } from '~/components/layout/PrimaryRouteLayout'
import { ShareSniff } from '~/components/bark/ShareSniff'
import { LoadingState, EmptyState } from '~/components/ui'

export const Route = createFileRoute('/me/sniffs')({
  head: () => ({ meta: [{ title: 'Sniff friends — barkboard.club' }] }),
  // Auth gate: SSR beforeLoad redirects unauthed visitors to /signin — no flash.
  beforeLoad: ({ context, location }) => {
    if (!context.initialUser) {
      throw redirect({ to: '/signin', search: { redirect: location.href } })
    }
  },
  component: SniffsPage,
})

// ─── Types ────────────────────────────────────────────────────────────────────

interface Dog {
  id: string
  name: string
  breed: string | null
  photo_url: string | null
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function SniffsPage() {
  const [dogs, setDogs] = useState<Dog[] | null>(null)
  const [authed, setAuthed] = useState<boolean | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/auth/get-session')
      .then(r => r.json() as Promise<{ user?: unknown } | null>)
      .then(session => {
        if (!session?.user) {
          setAuthed(false)
          setLoading(false)
          return
        }
        setAuthed(true)
        return fetch('/api/dogs')
          .then(r => r.json() as Promise<Dog[]>)
          .then(setDogs)
          .catch(() => setDogs([]))
      })
      .catch(() => {
        setAuthed(false)
        setLoading(false)
      })
      .finally(() => setLoading(false))
  }, [])

  return (
    <PrimaryRouteLayout>
      <div className="mb-6">
        <h1 className="text-3xl font-display font-extrabold text-[color:var(--color-bark)]">
          Sniffs
        </h1>
        <p className="text-sm text-[color:var(--color-mud)] mt-1">
          Share a link so new friends can sniff your dog at the park.
        </p>
      </div>

      {loading ? (
        <LoadingState />
      ) : authed === false ? (
        <EmptyState
          bordered
          icon={<span aria-hidden>🐾</span>}
          title="Sign in to share your dogs"
          action={
            <Link
              to="/signin"
              search={{ redirect: undefined }}
              className="inline-flex px-4 py-2 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              Sign in
            </Link>
          }
        />
      ) : !dogs || dogs.length === 0 ? (
        <EmptyState
          bordered
          icon={<span aria-hidden>🐾</span>}
          title="No dogs yet"
          body="Add a dog first, then share their invite link to make sniff connections."
          action={
            <Link
              to="/me/dogs"
              className="inline-flex px-4 py-2 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              Add a dog
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {dogs.map(dog => (
            <ShareSniff key={dog.id} dog={dog} />
          ))}
        </div>
      )}
    </PrimaryRouteLayout>
  )
}
