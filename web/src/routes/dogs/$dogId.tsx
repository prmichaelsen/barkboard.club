// /dogs/:dogId — Public dog profile (FR4) + bark-board posts (FR10 + FR17)
// Social attribution is by dog only — no user name or email on this page.
// FR17 adds: social counts (woof/yip/rebark), locked-rebark cards, @mention text.

import { createFileRoute, Link, Outlet } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { ArrowLeft, Bone, Flame, MapPin, Moon, Sunrise, Zap, Users } from 'lucide-react'
import { DogSilhouette } from '~/components/icons'
import { BarkCard, type SocialPost } from '~/components/bark/BarkCard'
import { useImageUpload } from '~/lib/upload/useImageUpload'
import { ACHIEVEMENT_COPY, ACHIEVEMENTS_SECTION_HEADER, ACHIEVEMENTS_EMPTY_STATE } from '~/lib/achievements/copy'
import { relativeTime } from '~/lib/utils/relativeTime'
import { LoadingState } from '~/components/ui'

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

// ─── BarkBuddySection ────────────────────────────────────────────────────────

interface BarkBuddyBroadcastRow {
  broadcaster_dog_id: string
  audience_dog_id: string
  audience_muted: boolean
  audience_dog_name: string
  audience_dog_photo_url: string | null
  audience_owner_id: string | null
  audience_owner_display_name: string | null
}

interface BarkBuddyAudienceRow {
  broadcaster_dog_id: string
  audience_dog_id: string
  audience_muted: boolean
  broadcaster_dog_name: string
  broadcaster_dog_photo_url: string | null
  broadcaster_owner_id: string | null
  broadcaster_owner_display_name: string | null
}

interface BarkBuddyData {
  as_broadcaster: BarkBuddyBroadcastRow[]
  as_audience: BarkBuddyAudienceRow[]
}

interface BarkBuddySectionProps {
  dog: PublicDog
}

function BarkBuddySection({ dog }: BarkBuddySectionProps) {
  const [data, setData] = useState<BarkBuddyData | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionError, setActionError] = useState<string | null>(null)
  const [showAddListener, setShowAddListener] = useState(false)
  const [eligible, setEligible] = useState<{ id: string; name: string; photo_url: string | null }[]>([])
  const [addingId, setAddingId] = useState<string | null>(null)

  function loadData() {
    setLoading(true)
    fetch('/api/bark-buddies')
      .then(r => r.json() as Promise<BarkBuddyData>)
      .then(setData)
      .catch(() => setData({ as_broadcaster: [], as_audience: [] }))
      .finally(() => setLoading(false))
  }

  useEffect(() => { loadData() }, [dog.id])

  // Rows where this dog is the broadcaster (i.e. dogs we're broadcasting to)
  const broadcastingTo = data?.as_broadcaster.filter(r => r.broadcaster_dog_id === dog.id) ?? []
  // Rows where this dog is the audience member (i.e. broadcasters who've added us)
  const addedTo = data?.as_audience.filter(r => r.audience_dog_id === dog.id) ?? []

  async function handleRemove(audienceDogId: string) {
    setActionError(null)
    try {
      const res = await fetch('/api/bark-buddies', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ broadcasterDogId: dog.id, audienceDogId }),
      })
      if (!res.ok) {
        const err = await res.json() as { error: unknown }
        setActionError(typeof err.error === 'string' ? err.error : 'Remove failed.')
        return
      }
      loadData()
    } catch {
      setActionError('Something went wrong.')
    }
  }

  async function handleToggleMute(audienceDogId: string, currentlyMuted: boolean) {
    setActionError(null)
    try {
      const res = await fetch('/api/bark-buddies/mute', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ broadcasterDogId: dog.id, audienceDogId, muted: !currentlyMuted }),
      })
      if (!res.ok) {
        const err = await res.json() as { error: unknown }
        setActionError(typeof err.error === 'string' ? err.error : 'Mute toggle failed.')
        return
      }
      loadData()
    } catch {
      setActionError('Something went wrong.')
    }
  }

  async function handleShowAddListener() {
    setShowAddListener(true)
    setEligible([])
    const res = await fetch(`/api/bark-buddies/eligible?broadcasterDogId=${dog.id}`)
    const data = await res.json() as { eligible: typeof eligible }
    setEligible(data.eligible)
  }

  async function handleAddListener(audienceDogId: string) {
    setAddingId(audienceDogId)
    const res = await fetch('/api/bark-buddies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ broadcasterDogId: dog.id, audienceDogId }),
    })
    setAddingId(null)
    if (res.ok) {
      setShowAddListener(false)
      setEligible([])
      loadData()
    } else {
      const err = await res.json() as { error: unknown }
      setActionError(typeof err.error === 'string' ? err.error : 'Add failed.')
    }
  }

  return (
    <div className="mt-6">
      <h2 className="text-base font-display font-bold text-[color:var(--color-bark)] mb-4 flex items-center gap-2">
        Bark Buddies
      </h2>

      {loading ? (
        <LoadingState size="sm" />
      ) : (
        <div className="space-y-5">
          {actionError && (
            <p className="text-xs text-red-500">{actionError}</p>
          )}

          {/* My Listeners — dogs we granted visibility */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[color:var(--color-mud)] opacity-60 mb-2">
              My Listeners
            </p>
            {broadcastingTo.length === 0 ? (
              <p className="text-sm text-[color:var(--color-mud)] opacity-60 italic">
                No listeners yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {broadcastingTo.map(row => (
                  <li
                    key={row.audience_dog_id}
                    className="flex items-center gap-3 bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-xl px-3 py-2"
                  >
                    <div className="w-6 h-6 rounded-full bg-[color:var(--color-bone)] border border-white shadow overflow-hidden flex items-center justify-center shrink-0">
                      {row.audience_dog_photo_url
                        ? <img src={row.audience_dog_photo_url} alt={row.audience_dog_name} className="w-full h-full object-cover" />
                        : <DogSilhouette size={14} aria-hidden />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-sm text-[color:var(--color-bark)] font-medium block truncate">
                        {row.audience_dog_name}
                      </span>
                      {row.audience_owner_id && row.audience_owner_display_name && (
                        <Link
                          to="/profile/$ownerId"
                          params={{ ownerId: row.audience_owner_id }}
                          className="text-[10px] text-[color:var(--color-paw)] hover:underline truncate"
                        >
                          {row.audience_owner_display_name}
                        </Link>
                      )}
                    </div>
                    <button
                      onClick={() => handleToggleMute(row.audience_dog_id, row.audience_muted)}
                      className="text-xs px-2 py-1 rounded-full border border-[color:var(--color-bone)] text-[color:var(--color-mud)] hover:border-[color:var(--color-paw)] hover:text-[color:var(--color-paw)] transition-colors"
                    >
                      {row.audience_muted ? 'Unmute' : 'Mute'}
                    </button>
                    <button
                      onClick={() => handleRemove(row.audience_dog_id)}
                      className="text-xs px-2 py-1 rounded-full border border-[color:var(--color-bone)] text-[color:var(--color-mud)] hover:border-red-400 hover:text-red-500 transition-colors"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {/* Add listener */}
            {!showAddListener ? (
              <button
                onClick={handleShowAddListener}
                className="mt-2 text-xs px-3 py-1.5 rounded-full border border-dashed border-[color:var(--color-bone)] text-[color:var(--color-mud)] hover:border-[color:var(--color-paw)] hover:text-[color:var(--color-paw)] transition-colors"
              >
                + Add listener
              </button>
            ) : eligible.length === 0 ? (
              <p className="mt-2 text-sm text-[color:var(--color-mud)] opacity-60 italic">
                No eligible friends — mutual sniffs only.
              </p>
            ) : (
              <ul className="mt-2 space-y-1">
                {eligible.map(e => (
                  <li key={e.id} className="flex items-center gap-2">
                    <div className="w-5 h-5 rounded-full bg-[color:var(--color-bone)] overflow-hidden flex items-center justify-center shrink-0">
                      {e.photo_url
                        ? <img src={e.photo_url} alt={e.name} className="w-full h-full object-cover" />
                        : <DogSilhouette size={12} aria-hidden />}
                    </div>
                    <span className="text-sm text-[color:var(--color-bark)] flex-1">{e.name}</span>
                    <button
                      onClick={() => handleAddListener(e.id)}
                      disabled={addingId === e.id}
                      className="text-xs px-2 py-1 rounded-full border border-[color:var(--color-bone)] text-[color:var(--color-mud)] hover:border-[color:var(--color-paw)] hover:text-[color:var(--color-paw)] transition-colors disabled:opacity-50"
                    >
                      {addingId === e.id ? '…' : 'Add'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Listening To — broadcasters that include this dog as audience */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[color:var(--color-mud)] opacity-60 mb-2">
              Listening To
            </p>
            {addedTo.length === 0 ? (
              <p className="text-sm text-[color:var(--color-mud)] opacity-60 italic">
                {dog.name} isn't listening to anyone yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {addedTo.map(row => (
                  <li
                    key={row.broadcaster_dog_id}
                    className="flex items-center gap-3 bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-xl px-3 py-2"
                  >
                    <div className="w-6 h-6 rounded-full bg-[color:var(--color-bone)] border border-white shadow overflow-hidden flex items-center justify-center shrink-0">
                      {row.broadcaster_dog_photo_url
                        ? <img src={row.broadcaster_dog_photo_url} alt={row.broadcaster_dog_name} className="w-full h-full object-cover" />
                        : <DogSilhouette size={14} aria-hidden />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-sm text-[color:var(--color-bark)] font-medium block truncate">
                        {row.broadcaster_dog_name}
                      </span>
                      {row.broadcaster_owner_id && row.broadcaster_owner_display_name && (
                        <Link
                          to="/profile/$ownerId"
                          params={{ ownerId: row.broadcaster_owner_id }}
                          className="text-[10px] text-[color:var(--color-paw)] hover:underline truncate"
                        >
                          {row.broadcaster_owner_display_name}
                        </Link>
                      )}
                    </div>
                    {row.audience_muted && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[color:var(--color-bone)] text-[color:var(--color-mud)] opacity-70">
                        muted
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── CheckinHistorySection ───────────────────────────────────────────────────

interface CheckinHistoryEntry {
  id: string
  park_id: string
  park_name: string
  arrived_at: number
  departed_at: number | null
  eta_label: string
  vibe_note: string | null
  verified_at: number | null
  verified_distance_m: number | null
}

function CheckinHistorySection({ dogId }: { dogId: string }) {
  const [history, setHistory] = useState<CheckinHistoryEntry[] | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`/api/dogs/${dogId}/checkins`)
      .then(r => r.ok ? r.json() as Promise<CheckinHistoryEntry[]> : Promise.resolve([]))
      .then(setHistory)
      .catch(() => setHistory([]))
      .finally(() => setLoading(false))
  }, [dogId])

  return (
    <div className="mt-6">
      <h2 className="text-base font-display font-bold text-[color:var(--color-bark)] mb-4 flex items-center gap-2">
        <MapPin size={16} /> Check-in history
      </h2>

      {loading ? (
        <LoadingState className="py-4" />
      ) : !history || history.length === 0 ? (
        <div className="text-center py-6 border-2 border-dashed border-[color:var(--color-bone)] rounded-2xl">
          <p className="text-sm text-[color:var(--color-mud)]">No check-ins yet.</p>
        </div>
      ) : (
        <ul className="space-y-1.5">
          {history.map(entry => (
            <li
              key={entry.id}
              className="flex items-center gap-3 px-4 py-2.5 bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-xl"
            >
              <Link
                to="/parks/$parkId"
                params={{ parkId: entry.park_id }}
                className="text-sm font-medium text-[color:var(--color-bark)] hover:text-[color:var(--color-paw)] transition-colors flex-1 min-w-0 truncate"
              >
                {entry.park_name}
              </Link>
              {entry.verified_at && (
                <span
                  title={`Verified within ${Math.round(entry.verified_distance_m ?? 0)}m`}
                  className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-green-700 bg-green-50 border border-green-200 rounded-full px-1.5 py-0.5 shrink-0"
                >
                  ✓
                </span>
              )}
              <span className="text-xs text-[color:var(--color-mud)] shrink-0">
                {relativeTime(entry.arrived_at)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ─── AchievementsSection (FR19) ───────────────────────────────────────────────

interface AchievementEntry {
  id: string
  dog_id: string
  kind: string
  awarded_at: number
  metadata: string | null
}

// Icon map — decoupled from copy registry (which carries displayName + flavorText).
// Add new kinds here as compute.ts grows.
const ACHIEVEMENT_ICON: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  barkstreak_3:   Flame,
  barkstreak_7:   Flame,
  barkstreak_30:  Flame,
  double_trouble: Zap,
  pawplorer_3:    MapPin,
  pawplorer_5:    MapPin,
  pawplorer_10:   MapPin,
  pack_leader:    Users,
  early_bird:     Sunrise,
  night_howl:     Moon,
  dog_pack_3:     Users,
}

function relativeAwardTime(ts: number): string {
  const diff = Date.now() - ts
  const days = Math.floor(diff / 86_400_000)
  if (days === 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 30) return `${days}d ago`
  return new Date(ts).toLocaleDateString()
}

function AchievementsSection({ dogId }: { dogId: string }) {
  const [awards, setAwards] = useState<AchievementEntry[] | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`/api/dogs/${dogId}/achievements?limit=6`)
      .then(r => r.ok ? (r.json() as Promise<AchievementEntry[]>) : Promise.resolve([]))
      .then(setAwards)
      .catch(() => setAwards([]))
      .finally(() => setLoading(false))
  }, [dogId])

  if (loading) return null

  if (!awards || awards.length === 0) {
    return (
      <div className="mt-8">
        <h2 className="font-display font-bold text-[color:var(--color-bark)] text-lg mb-3">
          {ACHIEVEMENTS_SECTION_HEADER}
        </h2>
        <div className="text-center py-6 border-2 border-dashed border-[color:var(--color-bone)] rounded-2xl">
          <p className="text-sm text-[color:var(--color-mud)]">{ACHIEVEMENTS_EMPTY_STATE}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mt-8">
      <h2 className="font-display font-bold text-[color:var(--color-bark)] text-lg mb-3">
        {ACHIEVEMENTS_SECTION_HEADER}
      </h2>
      <ul role="list" className="grid grid-cols-2 gap-2">
        {awards.map(award => {
          const copy = ACHIEVEMENT_COPY[award.kind]
          const Icon = ACHIEVEMENT_ICON[award.kind] ?? Zap
          const label = copy?.displayName ?? award.kind
          const caption = copy?.flavorText ?? ''
          return (
            <li
              key={award.id}
              aria-label={`${label}${caption ? ': ' + caption : ''}`}
              className="flex items-start gap-2.5 p-3 bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-xl"
            >
              <div
                className="shrink-0 w-8 h-8 rounded-full bg-[color:var(--color-paw)]/10 flex items-center justify-center"
                aria-hidden="true"
              >
                <Icon size={16} className="text-[color:var(--color-paw)]" aria-hidden />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[color:var(--color-bark)] truncate">{label}</p>
                <p className="text-[10px] text-[color:var(--color-mud)] opacity-70 leading-snug">{caption}</p>
                <p className="text-[10px] text-[color:var(--color-mud)] opacity-50 mt-0.5">{relativeAwardTime(award.awarded_at)}</p>
              </div>
            </li>
          )
        })}
      </ul>
      <div className="mt-3 text-center">
        <Link
          to="/dogs/$dogId/achievements"
          params={{ dogId }}
          className="text-xs text-[color:var(--color-paw)] hover:underline"
        >
          View all achievements →
        </Link>
      </div>
    </div>
  )
}

// ─── BarkboardSection ────────────────────────────────────────────────────────

interface BarkboardSectionProps {
  dog: PublicDog
  isOwner: boolean
  viewerDogId: string | null
}

function BarkboardSection({ dog, isOwner, viewerDogId }: BarkboardSectionProps) {
  const [posts, setPosts] = useState<SocialPost[] | null>(null)
  const [loadingPosts, setLoadingPosts] = useState(true)
  const [accessDenied, setAccessDenied] = useState(false)
  const [text, setText] = useState('')
  const [postPhotoUrl, setPostPhotoUrl] = useState<string | undefined>()
  const photoUpload = useImageUpload({
    kind: 'post',
    optional: true,
    onUploaded: ({ photoUrl }) => setPostPhotoUrl(photoUrl),
  })
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  function loadPosts() {
    setLoadingPosts(true)
    fetch(`/api/dogs/${dog.id}/barkboard`)
      .then(async res => {
        if (res.ok) {
          const data = await res.json() as SocialPost[]
          setPosts(data)
          setAccessDenied(false)
        } else if (res.status === 404) {
          setAccessDenied(true)
          setPosts([])
        } else {
          setPosts([])
        }
      })
      .catch(() => { setPosts([]) })
      .finally(() => setLoadingPosts(false))
  }

  useEffect(() => {
    loadPosts()
  }, [dog.id])

  async function handlePost(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      const photoUrl = postPhotoUrl
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dogId: dog.id,
          text: text.trim(),
          photoUrl,
        }),
      })
      if (!res.ok) {
        const err = await res.json() as { error: unknown }
        setSubmitError(typeof err.error === 'string' ? err.error : 'Failed to bark.')
        return
      }
      setText('')
      loadPosts()
      setPostPhotoUrl(undefined)
      photoUpload.reset()
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(postId: string) {
    setDeletingId(postId)
    try {
      await fetch(`/api/posts/${postId}`, { method: 'DELETE' })
      setPosts(prev => prev?.filter(p => p.id !== postId) ?? null)
    } catch {
      // silent
    } finally {
      setDeletingId(null)
    }
  }

  function renderPostsList() {
    if (loadingPosts) return <LoadingState size="sm" />
    if (accessDenied && !isOwner) return (
      <p className="text-sm text-center text-[color:var(--color-mud)] py-8">
        Sniff {dog.name} to see their bark history.
      </p>
    )
    if (!posts || posts.length === 0) return (
      <div className="text-center py-8 border-2 border-dashed border-[color:var(--color-bone)] rounded-2xl">
        <p className="text-2xl mb-2" aria-hidden>🐾</p>
        <p className="text-sm text-[color:var(--color-mud)]">
          {isOwner ? `${dog.name} hasn't barked yet. Be the first!` : `${dog.name} hasn't barked yet.`}
        </p>
      </div>
    )
    return (
      <ul className="space-y-3">
        {posts.map(post => (
          <BarkCard
            key={post.id}
            post={post}
            viewerDogId={viewerDogId}
            isOwner={isOwner}
            onDelete={() => handleDelete(post.id)}
            deletingId={deletingId}
            onAction={loadPosts}
          />
        ))}
      </ul>
    )
  }

  return (
    <div className="mt-6">
      <h2 className="text-base font-display font-bold text-[color:var(--color-bark)] mb-4 flex items-center gap-2">
        <Bone size={16} /> Barkboard
      </h2>

      {/* Post composer (owner only) */}
      {isOwner && (
        <form onSubmit={handlePost} className="mb-5 bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-2xl p-4 space-y-3">
          <textarea
            value={text}
            onChange={e => setText(e.target.value.slice(0, 1000))}
            placeholder={`What's ${dog.name} up to?`}
            rows={3}
            aria-label={`Write a bark as ${dog.name}`}
            className="w-full resize-none rounded-xl border border-[color:var(--color-bone)] bg-white px-3 py-2 text-base text-[color:var(--color-bark)] placeholder:text-[color:var(--color-mud)]/50 focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
          />
          {/* Photo preview (done state — above action bar) */}
          {photoUpload.state.status === 'done' && (
            <div className="relative w-24 h-24">
              <img src={photoUpload.state.localUrl ?? photoUpload.state.photoUrl} alt="Preview" className="w-24 h-24 object-cover rounded-xl border border-[color:var(--color-bone)]" />
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => { photoUpload.reset(); setPostPhotoUrl(undefined) }}
                className="absolute -top-1.5 -right-1.5 bg-white border border-[color:var(--color-bone)] rounded-full w-5 h-5 flex items-center justify-center text-[color:var(--color-mud)] hover:text-red-500"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>
          )}
          <div className="flex items-center gap-3">
            {/* Photo upload — idle: compact button; uploading: status; error: message */}
            {photoUpload.state.status === 'idle' && (
              <button
                type="button"
                onClick={photoUpload.select}
                className="text-xs text-[color:var(--color-mud)] hover:text-[color:var(--color-paw)] transition-colors flex items-center gap-1"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
                Photo
              </button>
            )}
            {photoUpload.state.status === 'uploading' && (
              <span className="text-xs text-[color:var(--color-mud)]">
                {`Uploading… ${Math.round(photoUpload.state.progress * 100)}%`}
              </span>
            )}
            {photoUpload.state.status === 'error' && (
              <span className="text-xs text-red-500">{photoUpload.state.error}</span>
            )}
            <span className="text-xs text-[color:var(--color-mud)] opacity-40 flex-1 text-right">
              {text.length}/1000
            </span>
            <button
              type="submit"
              disabled={submitting || !text.trim()}
              className="px-5 py-1.5 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-40"
            >
              {submitting ? 'Barking…' : 'Bark'}
            </button>
          </div>
          {submitError && <p className="text-xs text-red-500">{submitError}</p>}
        </form>
      )}

      {/* Posts list */}
      {renderPostsList()}
    </div>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

function DogProfilePage() {
  const { dogId } = Route.useParams()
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

    // Check if viewer owns this dog (best-effort, non-blocking)
    fetch('/api/auth/get-session')
      .then(r => r.json() as Promise<{ user?: unknown } | null>)
      .then(d => {
        if (d?.user) {
          return fetch('/api/dogs').then(r => r.json() as Promise<{ id: string }[]>)
        }
        return null
      })
      .then(dogs => {
        if (dogs) {
          setIsOwner(dogs.some(d => d.id === dogId))
          if (dogs.length > 0) setViewerDogId(dogs[0].id)
        }
      })
      .catch(() => {})
  }, [dogId])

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
