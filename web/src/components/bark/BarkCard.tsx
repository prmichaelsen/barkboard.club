// BarkCard — renders one bark/rebark/quote_rebark/yip card (FR17).
// Uses MentionText for text, SocialControls for action row, LockedRebarkCard for locked embeds.

import { Link } from '@tanstack/react-router'
import { Repeat2, X } from 'lucide-react'
import { DogSilhouette } from '~/components/icons'
import { SocialControls } from '~/components/bark/SocialControls'
import { LockedRebarkCard } from '~/components/bark/LockedRebarkCard'
import { MentionText } from '~/components/bark/MentionText'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface OriginalPost {
  id: string
  dog_id: string
  text?: string
  photo_url?: string | null
  kind?: string
  created_at?: number
  woof_count?: number
  yip_count?: number
  rebark_count?: number
  is_woofed_by_viewer?: boolean
  locked: boolean
  dog: { id: string; name: string; photo_url: string | null } | null
}

export interface SocialPost {
  id: string
  dog_id: string
  text: string
  photo_url: string | null
  kind: 'bark' | 'rebark' | 'quote_rebark' | 'yip'
  reply_to_post_id: string | null
  reposted_post_id: string | null
  created_at: number
  woof_count: number
  yip_count: number
  rebark_count: number
  is_woofed_by_viewer: boolean
  allow_rebarks?: number
  original_post?: OriginalPost | null
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function relativeTime(ts: number): string {
  const diff = Date.now() - ts
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

// ─── Component ────────────────────────────────────────────────────────────────

interface BarkCardProps {
  post: SocialPost
  viewerDogId: string | null
  isOwner: boolean
  onDelete?: () => void
  deletingId?: string | null
}

export function BarkCard({ post, viewerDogId, isOwner, onDelete, deletingId }: BarkCardProps) {
  const isRebarkKind = post.kind === 'rebark' || post.kind === 'quote_rebark'
  // Pure rebark: kind===rebark and text is empty — skip text block
  const showText = !(post.kind === 'rebark' && !post.text)

  return (
    <li className="bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-2xl p-4">
      {/* Rebark / quote-rebark header */}
      {isRebarkKind && (
        <p className="text-[10px] text-[color:var(--color-mud)] opacity-60 mb-2 flex items-center gap-1">
          <Repeat2 size={11} aria-hidden />
          Rebarked
        </p>
      )}

      {/* Yip header */}
      {post.kind === 'yip' && (
        <p className="text-[10px] text-[color:var(--color-mud)] opacity-60 mb-2">
          ↩ yipped
        </p>
      )}

      {/* Post text */}
      {showText && post.text && (
        <div className="flex items-start justify-between gap-2">
          <MentionText
            text={post.text}
            className="text-sm text-[color:var(--color-bark)] leading-relaxed whitespace-pre-wrap flex-1"
          />
          {isOwner && (
            <button
              onClick={onDelete}
              disabled={deletingId === post.id}
              className="shrink-0 text-[color:var(--color-mud)] hover:text-red-500 transition-colors disabled:opacity-50"
              title="Delete bark"
              aria-label="Delete bark"
            >
              {deletingId === post.id ? '…' : <X size={14} aria-hidden />}
            </button>
          )}
        </div>
      )}

      {/* Delete button for pure rebarks (no text body) */}
      {post.kind === 'rebark' && !post.text && isOwner && (
        <div className="flex justify-end">
          <button
            onClick={onDelete}
            disabled={deletingId === post.id}
            className="text-[color:var(--color-mud)] hover:text-red-500 transition-colors disabled:opacity-50"
            title="Delete rebark"
            aria-label="Delete rebark"
          >
            {deletingId === post.id ? '…' : <X size={14} aria-hidden />}
          </button>
        </div>
      )}

      {/* Own photo */}
      {post.photo_url && (
        <img
          src={post.photo_url}
          alt="Bark photo"
          className="mt-3 rounded-xl w-full max-h-64 object-cover border border-[color:var(--color-bone)]"
        />
      )}

      {/* Embedded original for rebarks / quote-rebarks */}
      {isRebarkKind && post.original_post && (
        <div className="bg-white/70 border border-[color:var(--color-bone)] rounded-xl px-3 py-2 mt-2">
          {post.original_post.locked ? (
            post.original_post.dog ? (
              <LockedRebarkCard dog={post.original_post.dog} />
            ) : null
          ) : (
            <>
              {post.original_post.dog && (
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
                  {post.original_post.created_at != null && (
                    <span className="text-[10px] text-[color:var(--color-mud)] opacity-50">
                      {relativeTime(post.original_post.created_at)}
                    </span>
                  )}
                </div>
              )}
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
            </>
          )}
        </div>
      )}

      {/* Timestamp */}
      <p className="mt-2 text-[10px] text-[color:var(--color-mud)] opacity-60">
        {relativeTime(post.created_at)}
      </p>

      {/* Social controls */}
      <SocialControls
        postId={post.id}
        viewerDogId={viewerDogId}
        initialWoofed={post.is_woofed_by_viewer}
        initialWoofCount={post.woof_count}
        yipCount={post.yip_count}
        rebarkCount={post.rebark_count}
        allowRebarks={(post.allow_rebarks ?? 1) !== 0}
        onAction={undefined}
      />
    </li>
  )
}
