import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

export const Route = createFileRoute('/')({
  component: Home,
})

// ─── Types ───────────────────────────────────────────────────────────────────

interface BuddyCheckin {
  id: string
  dog_id: string
  park_id: string
  arrived_at: number
  departed_at: number | null
  eta_label: string
  vibe_note: string | null
  dog_name: string
  dog_breed: string | null
  dog_photo_url: string | null
  park_name: string
  audience_dog_id: string
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function relativeTime(ts: number): string {
  const diff = Date.now() - ts
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

// ─── BuddyFeed ───────────────────────────────────────────────────────────────

function BuddyFeed() {
  const [checkins, setCheckins] = useState<BuddyCheckin[] | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/bark-buddies/feed')
      .then(r => r.json() as Promise<BuddyCheckin[]>)
      .then(setCheckins)
      .catch(() => setCheckins([]))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
      {/* Nav */}
      <nav className="flex items-center gap-4 mb-8 text-sm text-[color:var(--color-mud)]">
        <Link to="/parks" className="hover:text-[color:var(--color-paw)] transition-colors">
          Parks
        </Link>
        <Link to="/me/dogs" className="hover:text-[color:var(--color-paw)] transition-colors">
          My dogs
        </Link>
      </nav>

      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-display font-extrabold text-[color:var(--color-bark)] mb-2">
          🐾 Bark buddy barkboard
        </h1>
        <p className="text-sm text-[color:var(--color-mud)]">
          Check-ins from dogs broadcasting to you
        </p>
      </div>

      {/* Feed */}
      {loading ? (
        <p className="text-sm text-[color:var(--color-mud)] text-center py-12">Loading…</p>
      ) : !checkins || checkins.length === 0 ? (
        <div className="text-center py-12 border-2 border-dashed border-[color:var(--color-bone)] rounded-2xl">
          <p className="text-3xl mb-3" aria-hidden>🐾</p>
          <p className="text-sm text-[color:var(--color-mud)] max-w-xs mx-auto">
            No bark buddy activity in the last 48 hours. Add mutual sniffs as your audience from their profile pages.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {checkins.map(c => (
            <li
              key={c.id}
              className="bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-2xl p-4"
            >
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-full bg-[color:var(--color-bone)] border-2 border-white shadow overflow-hidden flex items-center justify-center shrink-0">
                  {c.dog_photo_url
                    ? <img src={c.dog_photo_url} alt={c.dog_name} className="w-full h-full object-cover" />
                    : <div className="w-full h-full rounded-full bg-[color:var(--color-bone)]" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[color:var(--color-bark)] truncate">
                    {c.dog_name}
                    {c.dog_breed && (
                      <span className="font-normal text-[color:var(--color-mud)] opacity-70"> · {c.dog_breed}</span>
                    )}
                  </p>
                  <p className="text-xs text-[color:var(--color-mud)]">
                    {c.park_name}
                  </p>
                </div>
                <span className="text-xs text-[color:var(--color-mud)] opacity-60 shrink-0">
                  {relativeTime(c.arrived_at)}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs px-2 py-0.5 rounded-full bg-[color:var(--color-bone)] text-[color:var(--color-mud)] font-medium">
                  {c.eta_label}
                </span>
                {c.departed_at && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-[color:var(--color-bone)] text-[color:var(--color-mud)] opacity-60">
                    left {relativeTime(c.departed_at)}
                  </span>
                )}
              </div>

              {c.vibe_note && (
                <p className="mt-2 text-sm text-[color:var(--color-bark)] leading-relaxed italic">
                  "{c.vibe_note}"
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* Bottom link */}
      <div className="mt-10 text-center">
        <Link
          to="/parks"
          className="text-sm text-[color:var(--color-paw)] hover:underline"
        >
          Browse parks →
        </Link>
      </div>
    </div>
  )
}

// ─── Landing ─────────────────────────────────────────────────────────────────

function Landing() {
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center">
      <p className="text-6xl mb-6" aria-hidden>🐾</p>
      <h1 className="text-4xl sm:text-5xl font-display font-extrabold text-[color:var(--color-bark)] mb-4">
        barkboard
      </h1>
      <p className="text-lg text-[color:var(--color-mud)] mb-2">
        The dog park — but make it social.
      </p>
      <p className="text-sm text-[color:var(--color-mud)] mb-10 max-w-md mx-auto">
        Check in at the park. Bark in your dog's voice. Sniff new friends via link or QR.
        See who's there before you drive over.
      </p>
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <Link
          to="/signin"
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[color:var(--color-paw)] text-white font-semibold text-sm hover:opacity-90 transition-opacity"
        >
          Get your dog on the board
        </Link>
      </div>
      <p className="mt-8 text-xs text-[color:var(--color-mud)] opacity-60">
        Already have an account?{' '}
        <Link to="/signin" className="underline">Sign in</Link>
      </p>
    </div>
  )
}

// ─── Home (auth-conditional) ─────────────────────────────────────────────────

function Home() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null)

  useEffect(() => {
    fetch('/api/auth/get-session')
      .then(r => r.json() as Promise<{ user?: unknown } | null>)
      .then(d => setSignedIn(!!d?.user))
      .catch(() => setSignedIn(false))
  }, [])

  // While checking session, show nothing to avoid flash
  if (signedIn === null) return null

  if (signedIn) return <BuddyFeed />
  return <Landing />
}
