// /me/sniffs — Share your dogs to get new sniff connections
// Auth gate: shows sign-in prompt if unauthenticated.
// For each dog: show name, photo, and a Copy link button that generates the invite URL.

import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Share2, Copy, Check } from 'lucide-react'
import { DogSilhouette } from '~/components/icons'
import { PrimaryRouteLayout } from '~/components/layout/PrimaryRouteLayout'

export const Route = createFileRoute('/me/sniffs')({
  component: SniffsPage,
})

// ─── Types ────────────────────────────────────────────────────────────────────

interface Dog {
  id: string
  name: string
  breed: string | null
  photo_url: string | null
}

// ─── Dog invite card ──────────────────────────────────────────────────────────

function DogInviteCard({ dog }: { dog: Dog }) {
  const [token, setToken] = useState<string | null>(null)
  const [loadingToken, setLoadingToken] = useState(false)
  const [copied, setCopied] = useState(false)

  function fetchInvite() {
    if (token) return
    setLoadingToken(true)
    fetch(`/api/dogs/${dog.id}/invite`)
      .then(r => r.json() as Promise<{ token: string }>)
      .then(d => setToken(d.token))
      .catch(() => {})
      .finally(() => setLoadingToken(false))
  }

  // Eagerly fetch token on mount
  useEffect(() => {
    fetchInvite()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dog.id])

  const inviteUrl = token ? `${window.location.origin}/sniff/${token}` : null

  function handleCopy() {
    if (!inviteUrl) return
    navigator.clipboard.writeText(inviteUrl).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <div className="p-4 bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-xl space-y-3">
      {/* Dog header */}
      <Link
        to="/dogs/$dogId"
        params={{ dogId: dog.id }}
        className="flex items-center gap-3 group"
      >
        <div className="w-10 h-10 rounded-full bg-[color:var(--color-bone)] border-2 border-white shadow overflow-hidden flex items-center justify-center shrink-0">
          {dog.photo_url
            ? <img src={dog.photo_url} alt={dog.name} className="w-full h-full object-cover" />
            : <DogSilhouette size={20} className="text-[color:var(--color-mud)]" />}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[color:var(--color-bark)] group-hover:text-[color:var(--color-paw)] transition-colors truncate">
            {dog.name}
          </p>
          {dog.breed && (
            <p className="text-[10px] text-[color:var(--color-mud)] opacity-60 truncate">{dog.breed}</p>
          )}
        </div>
      </Link>

      {/* Invite link row */}
      {loadingToken ? (
        <p className="text-xs text-[color:var(--color-mud)]">Getting link…</p>
      ) : inviteUrl ? (
        <div>
          <p className="text-[10px] font-medium text-[color:var(--color-mud)] mb-1.5 flex items-center gap-1">
            <Share2 size={10} aria-hidden /> Invite link
          </p>
          <div className="flex items-center gap-2">
            <input
              readOnly
              value={inviteUrl}
              className="flex-1 min-w-0 px-2 py-1.5 text-xs bg-white border border-[color:var(--color-bone)] rounded-lg text-[color:var(--color-bark)] truncate select-all"
              onClick={e => (e.target as HTMLInputElement).select()}
            />
            <button
              onClick={handleCopy}
              className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg bg-[color:var(--color-paw)] text-white font-medium hover:opacity-90 transition-opacity"
            >
              {copied
                ? <><Check size={12} aria-hidden /> Copied</>
                : <><Copy size={12} aria-hidden /> Copy link</>}
            </button>
          </div>
        </div>
      ) : (
        <p className="text-xs text-red-500">Failed to load invite link.</p>
      )}
    </div>
  )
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
        <p className="text-sm text-[color:var(--color-mud)] text-center py-12">Loading…</p>
      ) : authed === false ? (
        <div className="text-center py-16 border-2 border-dashed border-[color:var(--color-bone)] rounded-2xl">
          <p className="text-4xl mb-4" aria-hidden>🐾</p>
          <p className="text-sm text-[color:var(--color-mud)] max-w-xs mx-auto mb-4">
            Sign in to share your dogs.
          </p>
          <Link
            to="/signin"
            search={{ redirect: undefined }}
            className="inline-flex px-4 py-2 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            Sign in
          </Link>
        </div>
      ) : !dogs || dogs.length === 0 ? (
        <div className="text-center py-16 border-2 border-dashed border-[color:var(--color-bone)] rounded-2xl">
          <p className="text-4xl mb-4" aria-hidden>🐾</p>
          <p className="text-sm text-[color:var(--color-mud)] max-w-xs mx-auto mb-4">
            Add a dog first, then share their invite link to make sniff connections.
          </p>
          <Link
            to="/me/dogs"
            className="inline-flex px-4 py-2 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            Add a dog
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {dogs.map(dog => (
            <DogInviteCard key={dog.id} dog={dog} />
          ))}
        </div>
      )}
    </PrimaryRouteLayout>
  )
}
