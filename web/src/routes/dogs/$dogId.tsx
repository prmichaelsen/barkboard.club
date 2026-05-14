// /dogs/:dogId — Public dog profile (FR4) + bark-board posts (FR10 + FR17)
// Social attribution is by dog only — no user name or email on this page.
// FR17 adds: social counts (woof/yip/rebark), locked-rebark cards, @mention text.

import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { Bone, Camera, Flame, X } from 'lucide-react'
import { DogSilhouette, Stick } from '~/components/icons'
import { BarkCard, type SocialPost } from '~/components/bark/BarkCard'

export const Route = createFileRoute('/dogs/$dogId')({
  component: DogProfilePage,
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

// ─── BarkBuddySection ────────────────────────────────────────────────────────

interface BarkBuddyBroadcastRow {
  broadcaster_dog_id: string
  audience_dog_id: string
  audience_muted: boolean
  audience_dog_name: string
  audience_dog_photo_url: string | null
}

interface BarkBuddyAudienceRow {
  broadcaster_dog_id: string
  audience_dog_id: string
  audience_muted: boolean
  broadcaster_dog_name: string
  broadcaster_dog_photo_url: string | null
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

  return (
    <div className="mt-6">
      <h2 className="text-base font-display font-bold text-[color:var(--color-bark)] mb-4 flex items-center gap-2">
        🐾 Bark buddies
      </h2>

      {loading ? (
        <p className="text-sm text-[color:var(--color-mud)] text-center py-6">Loading…</p>
      ) : (
        <div className="space-y-5">
          {actionError && (
            <p className="text-xs text-red-500">{actionError}</p>
          )}

          {/* Broadcasting to — dogs we granted visibility */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[color:var(--color-mud)] opacity-60 mb-2">
              Broadcasting to
            </p>
            {broadcastingTo.length === 0 ? (
              <p className="text-sm text-[color:var(--color-mud)] opacity-60 italic">
                Not broadcasting to anyone yet.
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
                    <span className="text-sm text-[color:var(--color-bark)] flex-1 font-medium">
                      {row.audience_dog_name}
                    </span>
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
            {/* TODO: Add "Add to my audience" flow — fetch eligible dogs (mutual sniffs not already in audience)
                and show a selector. Requires a GET /api/bark-buddies/eligible?broadcasterDogId=XXX endpoint
                or a sniff-list endpoint to filter candidates client-side. */}
          </div>

          {/* Added to — broadcasters that include this dog as audience */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[color:var(--color-mud)] opacity-60 mb-2">
              Added to
            </p>
            {addedTo.length === 0 ? (
              <p className="text-sm text-[color:var(--color-mud)] opacity-60 italic">
                No one has added {dog.name} as audience yet.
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
                    <span className="text-sm text-[color:var(--color-bark)] flex-1 font-medium">
                      {row.broadcaster_dog_name}
                    </span>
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
  const [photoFile, setPhotoFile] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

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

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null
    setPhotoFile(file)
    if (file) {
      const url = URL.createObjectURL(file)
      setPhotoPreview(url)
    } else {
      setPhotoPreview(null)
    }
  }

  async function uploadPhoto(file: File): Promise<string> {
    // Step 1: get signed upload URL
    const meta = await fetch('/api/photos/upload-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contentType: file.type, sizeBytes: file.size }),
    })
    if (!meta.ok) throw new Error('Could not get upload URL')
    const { uploadUrl, photoUrl } = await meta.json() as { uploadUrl: string; photoUrl: string }

    // Step 2: PUT file to signed URL
    const upload = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type },
      body: file,
    })
    if (!upload.ok) throw new Error('Photo upload failed')
    return photoUrl
  }

  async function handlePost(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      let photoUrl: string | undefined
      if (photoFile) {
        photoUrl = await uploadPhoto(photoFile)
      }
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
      setPhotoFile(null)
      setPhotoPreview(null)
      if (fileRef.current) fileRef.current.value = ''
      loadPosts()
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
            placeholder={`What's ${dog.name} up to? 🐾`}
            rows={3}
            className="w-full resize-none rounded-xl border border-[color:var(--color-bone)] bg-white px-3 py-2 text-sm text-[color:var(--color-bark)] placeholder:text-[color:var(--color-mud)]/50 focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
          />
          {/* Photo preview */}
          {photoPreview && (
            <div className="relative w-24 h-24">
              <img src={photoPreview} alt="Preview" className="w-24 h-24 object-cover rounded-xl border border-[color:var(--color-bone)]" />
              <button
                type="button"
                onClick={() => { setPhotoFile(null); setPhotoPreview(null); if (fileRef.current) fileRef.current.value = '' }}
                className="absolute -top-1.5 -right-1.5 bg-white border border-[color:var(--color-bone)] rounded-full w-5 h-5 flex items-center justify-center text-[color:var(--color-mud)] hover:text-red-500"
              >
                <X size={10} aria-hidden />
              </button>
            </div>
          )}
          <div className="flex items-center gap-3">
            <label className="cursor-pointer text-xs text-[color:var(--color-mud)] hover:text-[color:var(--color-paw)] transition-colors flex items-center gap-1">
              <Camera size={14} aria-hidden /> Photo
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                onChange={handleFileChange}
              />
            </label>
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
      {loadingPosts ? (
        <p className="text-sm text-[color:var(--color-mud)] text-center py-6">Loading…</p>
      ) : !posts || posts.length === 0 ? (
        <div className="text-center py-8 border-2 border-dashed border-[color:var(--color-bone)] rounded-2xl">
          <p className="text-2xl mb-2" aria-hidden>🐾</p>
          <p className="text-sm text-[color:var(--color-mud)]">
            {isOwner ? `${dog.name} hasn't barked yet. Be the first!` : `${dog.name} hasn't barked yet.`}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {posts.map(post => (
            <li key={post.id} className="bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-2xl p-4">
              {/* Rebark header — shows for rebarks without quote text */}
              {post.kind === 'rebark' && (
                <p className="text-[10px] text-[color:var(--color-mud)] opacity-60 mb-2 flex items-center gap-1">
                  ↩ rebarked
                </p>
              )}

              {/* Yip header */}
              {post.kind === 'yip' && (
                <p className="text-[10px] text-[color:var(--color-mud)] opacity-60 mb-2">
                  ↩ yipped
                </p>
              )}

              {/* Post body: quote-rebarks and plain barks/yips show their own text */}
              {(post.kind === 'bark' || post.kind === 'yip' || post.kind === 'quote_rebark') && post.text && (
                <div className="flex items-start justify-between gap-2">
                  <MentionText
                    text={post.text}
                    className="text-sm text-[color:var(--color-bark)] leading-relaxed whitespace-pre-wrap flex-1"
                  />
                  {isOwner && (
                    <button
                      onClick={() => handleDelete(post.id)}
                      disabled={deletingId === post.id}
                      className="shrink-0 text-[color:var(--color-mud)] hover:text-red-500 transition-colors disabled:opacity-50"
                      title="Delete bark"
                    >
                      {deletingId === post.id ? '…' : <X size={14} aria-hidden />}
                    </button>
                  )}
                </div>
              )}

              {/* Delete button for rebarks (no text body) */}
              {post.kind === 'rebark' && isOwner && (
                <div className="flex justify-end">
                  <button
                    onClick={() => handleDelete(post.id)}
                    disabled={deletingId === post.id}
                    className="text-[color:var(--color-mud)] hover:text-red-500 transition-colors disabled:opacity-50"
                    title="Delete rebark"
                  >
                    {deletingId === post.id ? '…' : <X size={14} aria-hidden />}
                  </button>
                </div>
              )}

              {/* Photo (own) */}
              {post.photo_url && (
                <img
                  src={post.photo_url}
                  alt="Bark photo"
                  className="mt-3 rounded-xl w-full max-h-64 object-cover border border-[color:var(--color-bone)]"
                />
              )}

              {/* Embedded original for rebarks / quote-rebarks */}
              {(post.kind === 'rebark' || post.kind === 'quote_rebark') && post.original_post && (
                <div className="mt-3">
                  {post.original_post.locked ? (
                    <LockedRebarkCard dog={post.original_post.dog} />
                  ) : (
                    <div className="border border-[color:var(--color-bone)] rounded-xl p-3 bg-white/60">
                      <div className="flex items-center gap-2 mb-1.5">
                        <div className="w-5 h-5 rounded-full bg-[color:var(--color-bone)] overflow-hidden flex items-center justify-center shrink-0">
                          {post.original_post.dog.photo_url ? (
                            <img
                              src={post.original_post.dog.photo_url}
                              alt={post.original_post.dog.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <DogSilhouette size={12} aria-hidden />
                          )}
                        </div>
                        <Link
                          to="/dogs/$dogId"
                          params={{ dogId: post.original_post.dog.id }}
                          className="text-xs font-semibold text-[color:var(--color-bark)] hover:underline"
                        >
                          {post.original_post.dog.name}
                        </Link>
                        <span className="text-[10px] text-[color:var(--color-mud)] opacity-50">
                          {relativeTime(post.original_post.created_at)}
                        </span>
                      </div>
                      {post.original_post.text && (
                        <MentionText
                          text={post.original_post.text}
                          className="text-xs text-[color:var(--color-bark)] leading-relaxed"
                        />
                      )}
                      {post.original_post.photo_url && (
                        <img
                          src={post.original_post.photo_url}
                          alt="Original bark photo"
                          className="mt-2 rounded-lg w-full max-h-40 object-cover border border-[color:var(--color-bone)]"
                        />
                      )}
                    </div>
                  )}
                </div>
              )}

              <p className="mt-2 text-[10px] text-[color:var(--color-mud)] opacity-60">
                {relativeTime(post.created_at)}
              </p>

              {/* Social controls — only shown when we have counts from barkboard endpoint */}
              {hasSocialCounts && (
                <SocialControls
                  postId={post.id}
                  viewerDogId={viewerDogId}
                  initialWoofed={post.is_woofed_by_viewer ?? false}
                  initialWoofCount={post.woof_count ?? 0}
                  yipCount={post.yip_count ?? 0}
                  rebarkCount={post.rebark_count ?? 0}
                  allowRebarks={(post.allow_rebarks ?? 1) !== 0}
                  onAction={loadPosts}
                />
              )}
            </li>
          ))}
        </ul>
      )}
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

  useEffect(() => {
    fetch(`/api/dogs/${dogId}`)
      .then(res => {
        if (res.status === 404) { setNotFound(true); return null }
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
        if (dogs) setIsOwner(dogs.some(d => d.id === dogId))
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
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-12">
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

          {(dog.favorite_stick || dog.nemesis) && (
            <div className="grid grid-cols-2 gap-4">
              {dog.favorite_stick && (
                <div className="bg-[color:var(--color-cloud)] rounded-xl p-4">
                  <div className="mb-1" aria-hidden><Stick size={18} /></div>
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
                  <div className="mb-1" aria-hidden><Flame size={18} /></div>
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

        {/* Footer CTA (non-owners only) */}
        {!isOwner && (
          <div className="border-t border-[color:var(--color-bone)] px-6 py-4 text-center">
            <p className="text-xs text-[color:var(--color-mud)] mb-3">
              Want to sniff {dog.name}? Get your dog on barkboard.
            </p>
            <Link
              to="/signin"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              🐾 Join barkboard
            </Link>
          </div>
        )}
      </div>

      {/* Bark-board posts */}
      <BarkboardSection dog={dog} isOwner={isOwner} />

      {/* Bark buddies (FR16) — owner only */}
      {isOwner && <BarkBuddySection dog={dog} />}
    </div>
  )
}
