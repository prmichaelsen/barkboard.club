// SocialControls — woof / yip / rebark action row for a bark card (FR17).
// Manages its own interaction state; parent supplies initial counts + viewer context.
// No emoji in code; uses custom Bone icon + lucide MessageCircle + Repeat2.

import { useState } from 'react'
import { MessageCircle, Repeat2 } from 'lucide-react'
import { Bone } from '~/components/icons'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface SocialControlsProps {
  postId: string
  /** null = not signed in — all controls disabled */
  viewerDogId: string | null
  initialWoofed: boolean
  initialWoofCount: number
  yipCount: number
  rebarkCount: number
  /** mirrors dogs.allow_rebarks; false → rebark button greyed out */
  allowRebarks: boolean
  /** called after a yip or rebark succeeds so parent can refresh */
  onAction?: () => void
}

// ─── Component ────────────────────────────────────────────────────────────────

export function SocialControls({
  postId,
  viewerDogId,
  initialWoofed,
  initialWoofCount,
  yipCount,
  rebarkCount,
  allowRebarks,
  onAction,
}: SocialControlsProps) {
  const [woofed, setWoofed] = useState(initialWoofed)
  const [woofCount, setWoofCount] = useState(initialWoofCount)
  const [woofing, setWoofing] = useState(false)

  const [showYipComposer, setShowYipComposer] = useState(false)
  const [yipText, setYipText] = useState('')
  const [submittingYip, setSubmittingYip] = useState(false)
  const [yipError, setYipError] = useState<string | null>(null)

  const [showRebarkMenu, setShowRebarkMenu] = useState(false)
  const [showQuoteComposer, setShowQuoteComposer] = useState(false)
  const [quoteText, setQuoteText] = useState('')
  const [submittingRebark, setSubmittingRebark] = useState(false)
  const [rebarkError, setRebarkError] = useState<string | null>(null)

  const disabled = !viewerDogId

  // ─── Woof ──────────────────────────────────────────────────────────────────

  async function handleWoof() {
    if (disabled || woofing) return
    setWoofing(true)
    try {
      const res = await fetch(`/api/posts/${postId}/woof`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dogId: viewerDogId }),
      })
      if (res.ok) {
        const data = await res.json() as { woofed: boolean }
        setWoofed(data.woofed)
        setWoofCount(prev => data.woofed ? prev + 1 : Math.max(0, prev - 1))
      }
    } catch { /* silent — optimistic already applied */ }
    setWoofing(false)
  }

  // ─── Yip ───────────────────────────────────────────────────────────────────

  async function handleYipSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!yipText.trim() || submittingYip || !viewerDogId) return
    setSubmittingYip(true)
    setYipError(null)
    try {
      const res = await fetch(`/api/posts/${postId}/yip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dogId: viewerDogId, text: yipText.trim() }),
      })
      if (!res.ok) {
        const err = await res.json() as { error?: string }
        setYipError(err.error ?? 'Yip failed.')
        return
      }
      setYipText('')
      setShowYipComposer(false)
      onAction?.()
    } catch {
      setYipError('Something went wrong.')
    } finally {
      setSubmittingYip(false)
    }
  }

  // ─── Rebark ────────────────────────────────────────────────────────────────

  async function handleRebark() {
    if (!viewerDogId || submittingRebark) return
    setSubmittingRebark(true)
    setRebarkError(null)
    try {
      const res = await fetch(`/api/posts/${postId}/rebark`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dogId: viewerDogId }),
      })
      if (!res.ok) {
        const err = await res.json() as { error?: string }
        setRebarkError(err.error ?? 'Rebark failed.')
        return
      }
      setShowRebarkMenu(false)
      onAction?.()
    } catch {
      setRebarkError('Something went wrong.')
    } finally {
      setSubmittingRebark(false)
    }
  }

  async function handleQuoteRebark(e: React.FormEvent) {
    e.preventDefault()
    if (!quoteText.trim() || submittingRebark || !viewerDogId) return
    setSubmittingRebark(true)
    setRebarkError(null)
    try {
      const res = await fetch(`/api/posts/${postId}/quote-rebark`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dogId: viewerDogId, text: quoteText.trim() }),
      })
      if (!res.ok) {
        const err = await res.json() as { error?: string }
        setRebarkError(err.error ?? 'Quote-rebark failed.')
        return
      }
      setQuoteText('')
      setShowQuoteComposer(false)
      setShowRebarkMenu(false)
      onAction?.()
    } catch {
      setRebarkError('Something went wrong.')
    } finally {
      setSubmittingRebark(false)
    }
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="mt-3 space-y-2">
      {/* Action row */}
      <div className="flex items-center gap-5 pt-0.5 border-t border-[color:var(--color-bone)]/50">
        {/* Woof */}
        <button
          onClick={handleWoof}
          disabled={disabled || woofing}
          className={`flex items-center gap-1.5 text-xs transition-colors ${
            woofed
              ? 'text-[color:var(--color-paw)] font-semibold'
              : 'text-[color:var(--color-mud)] hover:text-[color:var(--color-paw)]'
          } disabled:opacity-40 pt-2`}
          aria-label={woofed ? 'Un-woof' : 'Woof'}
          title={woofed ? 'Un-woof' : 'Woof'}
        >
          <Bone
            size={14}
            color={woofed ? 'var(--color-paw)' : 'currentColor'}
            strokeWidth={woofed ? 2.5 : 2}
            aria-hidden
          />
          {woofCount > 0 && <span aria-hidden>{woofCount}</span>}
          <span className="sr-only">{woofCount > 0 ? `${woofCount} woofs` : ''}</span>
        </button>

        {/* Yip */}
        <button
          onClick={() => { setShowYipComposer(v => !v); setYipError(null) }}
          disabled={disabled}
          className="flex items-center gap-1.5 text-xs text-[color:var(--color-mud)] hover:text-[color:var(--color-paw)] transition-colors disabled:opacity-40 pt-2"
          aria-label={`Yip${yipCount > 0 ? `, ${yipCount} yips` : ''}`}
          title="Yip"
        >
          <MessageCircle size={14} aria-hidden />
          {yipCount > 0 && <span aria-hidden>{yipCount}</span>}
        </button>

        {/* Rebark */}
        <div className="relative pt-2">
          <button
            onClick={() => {
              if (!disabled && allowRebarks) setShowRebarkMenu(v => !v)
            }}
            disabled={disabled || !allowRebarks}
            className="flex items-center gap-1.5 text-xs text-[color:var(--color-mud)] hover:text-[color:var(--color-paw)] transition-colors disabled:opacity-30"
            aria-label={allowRebarks ? `Rebark${rebarkCount > 0 ? `, ${rebarkCount} rebarks` : ''}` : 'Rebarks disabled by author'}
            title={allowRebarks ? 'Rebark' : 'Rebarks disabled by author'}
          >
            <Repeat2 size={14} aria-hidden />
            {rebarkCount > 0 && <span>{rebarkCount}</span>}
          </button>

          {showRebarkMenu && (
            <div className="absolute left-0 top-7 z-10 bg-white border border-[color:var(--color-bone)] rounded-xl shadow-lg py-1 min-w-[148px]">
              <button
                onClick={handleRebark}
                disabled={submittingRebark}
                className="w-full text-left px-4 py-2 text-xs text-[color:var(--color-bark)] hover:bg-[color:var(--color-cloud)] transition-colors disabled:opacity-50"
              >
                {submittingRebark ? 'Rebarking…' : 'Rebark'}
              </button>
              <button
                onClick={() => { setShowQuoteComposer(true); setShowRebarkMenu(false) }}
                className="w-full text-left px-4 py-2 text-xs text-[color:var(--color-bark)] hover:bg-[color:var(--color-cloud)] transition-colors"
              >
                Quote-rebark
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Yip composer */}
      {showYipComposer && (
        <form
          onSubmit={handleYipSubmit}
          className="bg-[color:var(--color-cloud)] rounded-xl border border-[color:var(--color-bone)] p-3 space-y-2"
        >
          <textarea
            value={yipText}
            onChange={e => setYipText(e.target.value.slice(0, 1000))}
            placeholder="Yip back…"
            rows={2}
            aria-label="Write a yip"
            className="w-full resize-none rounded-lg border border-[color:var(--color-bone)] bg-white px-3 py-2 text-base text-[color:var(--color-bark)] placeholder:text-[color:var(--color-mud)]/50 focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
            autoFocus
          />
          {yipError && <p className="text-xs text-red-500">{yipError}</p>}
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => { setShowYipComposer(false); setYipText(''); setYipError(null) }}
              className="px-3 py-1 rounded-full border border-[color:var(--color-bone)] text-xs text-[color:var(--color-mud)] hover:bg-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingYip || !yipText.trim()}
              className="px-4 py-1 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-40"
            >
              {submittingYip ? 'Yipping…' : 'Yip'}
            </button>
          </div>
        </form>
      )}

      {/* Quote-rebark composer */}
      {showQuoteComposer && (
        <form
          onSubmit={handleQuoteRebark}
          className="bg-[color:var(--color-cloud)] rounded-xl border border-[color:var(--color-bone)] p-3 space-y-2"
        >
          <textarea
            value={quoteText}
            onChange={e => setQuoteText(e.target.value.slice(0, 1000))}
            placeholder="Add your bark…"
            rows={2}
            aria-label="Quote rebark text"
            className="w-full resize-none rounded-lg border border-[color:var(--color-bone)] bg-white px-3 py-2 text-base text-[color:var(--color-bark)] placeholder:text-[color:var(--color-mud)]/50 focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)]/30"
            autoFocus
          />
          {rebarkError && <p className="text-xs text-red-500">{rebarkError}</p>}
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => { setShowQuoteComposer(false); setQuoteText(''); setRebarkError(null) }}
              className="px-3 py-1 rounded-full border border-[color:var(--color-bone)] text-xs text-[color:var(--color-mud)] hover:bg-white transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingRebark || !quoteText.trim()}
              className="px-4 py-1 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-40"
            >
              {submittingRebark ? 'Rebarking…' : 'Quote-rebark'}
            </button>
          </div>
        </form>
      )}

      {/* Rebark error outside composer */}
      {rebarkError && !showQuoteComposer && (
        <p className="text-xs text-red-500">{rebarkError}</p>
      )}
    </div>
  )
}
