// /profile/$ownerId — Public owner profile page (no auth required)

import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { PrimaryRouteLayout } from '~/components/layout/PrimaryRouteLayout'
import { relativeTime } from '~/lib/utils/relativeTime'

export const Route = createFileRoute('/profile/$ownerId')({
  head: () => ({ meta: [{ title: 'Profile — barkboard.club' }] }),
  component: OwnerProfilePage,
})

// ─── Types ────────────────────────────────────────────────────────────────────

interface OwnerProfile {
  owner: {
    id: string
    display_name: string
    dog_count: number
    buddy_count: number
  }
  dogs: Array<{
    id: string
    name: string
    breed: string | null
    photo_key: string | null
  }>
  recent_parks: Array<{
    park_id: string
    park_name: string
    last_visit: number
  }>
  recent_posts: Array<{
    id: string
    dog_name: string
    content: string
    created_at: number
    park_name: string | null
  }>
}

// ─── Dog avatar ──────────────────────────────────────────────────────────────

function DogAvatar({ name, photoKey }: { name: string; photoKey: string | null }) {
  const initial = name.charAt(0).toUpperCase()
  return (
    <div className="flex flex-col items-center gap-1.5 shrink-0">
      <div className="w-14 h-14 rounded-full bg-[color:var(--color-bone)] overflow-hidden flex items-center justify-center border-2 border-[color:var(--color-paw)]">
        {photoKey
          ? <img src={photoKey} alt={name} className="w-full h-full object-cover" />
          : <span className="text-xl font-bold text-[color:var(--color-mud)]">{initial}</span>
        }
      </div>
      <span className="text-xs text-[color:var(--color-bark)] font-medium max-w-[56px] text-center truncate">{name}</span>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function OwnerProfilePage() {
  const { ownerId } = Route.useParams()
  const [profile, setProfile] = useState<OwnerProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    fetch(`/api/profile/${ownerId}`)
      .then(async r => {
        if (r.status === 404) { setNotFound(true); return null }
        if (!r.ok) return null
        return r.json() as Promise<OwnerProfile>
      })
      .then(data => { if (data) setProfile(data) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [ownerId])

  return (
    <PrimaryRouteLayout>
      {/* Back nav */}
      <div className="sticky top-0 z-10 bg-[color:var(--color-cloud)]/90 backdrop-blur-sm pb-2 mb-4 -mx-4 px-4 pt-2 border-b border-[color:var(--color-bone)]">
        <button
          onClick={() => window.history.back()}
          className="flex items-center gap-1.5 text-sm text-[color:var(--color-paw)] font-medium hover:opacity-80 transition-opacity"
        >
          ← Back
        </button>
      </div>

      {loading ? (
        <div className="text-center py-16 text-[color:var(--color-mud)] text-sm">Loading…</div>
      ) : notFound ? (
        <div className="text-center py-16">
          <p className="text-[color:var(--color-mud)] text-sm">Profile not found.</p>
          <Link to="/" className="mt-4 inline-block text-[color:var(--color-paw)] text-sm underline">Go home</Link>
        </div>
      ) : profile ? (
        <div className="space-y-8">
          {/* Owner header */}
          <div>
            <h1 className="text-2xl font-display font-extrabold text-[color:var(--color-bark)] flex items-center gap-2">
              🐾 {profile.owner.display_name}
            </h1>
            <p className="text-sm text-[color:var(--color-mud)] mt-1">
              {profile.owner.dog_count} {profile.owner.dog_count === 1 ? 'dog' : 'dogs'}&nbsp;·&nbsp;{profile.owner.buddy_count} {profile.owner.buddy_count === 1 ? 'buddy' : 'buddies'}
            </p>
          </div>

          {/* Their dogs */}
          <section>
            <h2 className="text-xs font-semibold text-[color:var(--color-mud)] uppercase tracking-wide mb-3">Their Dogs</h2>
            {profile.dogs.length === 0 ? (
              <p className="text-sm text-[color:var(--color-mud)]">No dogs yet.</p>
            ) : (
              <div className="flex gap-4 overflow-x-auto pb-1 -mx-1 px-1">
                {profile.dogs.map(dog => (
                  <DogAvatar key={dog.id} name={dog.name} photoKey={dog.photo_key} />
                ))}
              </div>
            )}
          </section>

          {/* Recent parks */}
          <section>
            <h2 className="text-xs font-semibold text-[color:var(--color-mud)] uppercase tracking-wide mb-3">Recent Parks</h2>
            {profile.recent_parks.length === 0 ? (
              <p className="text-sm text-[color:var(--color-mud)]">No park visits in the last 30 days.</p>
            ) : (
              <ul className="space-y-2">
                {profile.recent_parks.map(park => (
                  <li key={park.park_id} className="flex items-center justify-between text-sm py-2 border-b border-[color:var(--color-bone)] last:border-0">
                    <span className="font-medium text-[color:var(--color-bark)]">{park.park_name}</span>
                    <span className="text-[color:var(--color-mud)] text-xs">{relativeTime(park.last_visit * 1000)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Recent posts */}
          <section>
            <h2 className="text-xs font-semibold text-[color:var(--color-mud)] uppercase tracking-wide mb-3">Recent Posts</h2>
            {profile.recent_posts.length === 0 ? (
              <p className="text-sm text-[color:var(--color-mud)]">No posts yet.</p>
            ) : (
              <div className="space-y-3">
                {profile.recent_posts.map(post => (
                  <div key={post.id} className="bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-xl px-4 py-3 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-[color:var(--color-bark)]">{post.dog_name}</span>
                      {post.park_name && (
                        <span className="text-xs text-[color:var(--color-mud)]">· {post.park_name}</span>
                      )}
                      <span className="text-xs text-[color:var(--color-mud)] ml-auto">{relativeTime(post.created_at * 1000)}</span>
                    </div>
                    <p className="text-sm text-[color:var(--color-bark)] leading-snug">{post.content}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="text-center py-16 text-[color:var(--color-mud)] text-sm">Something went wrong.</div>
      )}
    </PrimaryRouteLayout>
  )
}
