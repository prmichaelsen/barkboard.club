// BarkboardSection — dog barkboard feed + post composer (FR10 + FR17).
// Owner sees composer + posts. Non-owners see posts (or access-denied nudge if not sniff friends).

import { useEffect, useState } from 'react'
import { Bone } from 'lucide-react'
import { BarkCard, type SocialPost } from '~/components/bark/BarkCard'
import { useImageUpload } from '~/lib/upload/useImageUpload'
import { LoadingState } from '~/components/ui'
import type { PublicDog } from './types'

interface BarkboardSectionProps {
  dog: PublicDog
  isOwner: boolean
  viewerDogId: string | null
}

export function BarkboardSection({ dog, isOwner, viewerDogId }: BarkboardSectionProps) {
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
              <span role="alert" className="text-xs text-red-500">{photoUpload.state.error}</span>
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
