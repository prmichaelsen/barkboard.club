// ShareSniff — canonical share-a-dog widget.
// Shows dog identity + invite link + QR code with fullscreen modal.
//
// Canonical per decisions.yaml slug: sharesniff-consolidation (2026-05-14).
// Used on: Sniffs page (self-contained card) and My Dogs page (inline panel with close).
// Do NOT roll new share-sniff widgets — extend this one instead.
// See agent/patterns/sharesniff.md for usage guide.

import { useCallback, useEffect, useState } from 'react'
import { X, Share2, Copy, Check, Maximize2 } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { DogSilhouette } from '~/components/icons'

// ─── Minimal dog shape required by this component ────────────────────────────
// Compatible with Dog from ~/lib/dogs/server-fn and any superset thereof.

export interface ShareSniffDog {
  id: string
  name: string
  breed?: string | null
  photo_url?: string | null
}

// ─── Props ────────────────────────────────────────────────────────────────────

export interface ShareSniffProps {
  dog: ShareSniffDog
  /**
   * When provided, renders a close button (for inline/overlay usage on My Dogs).
   * Omit on the Sniffs page where the card IS the standalone widget.
   */
  onClose?: () => void
  /**
   * When true (default), shows dog avatar + name + breed header with a link to the dog profile.
   * Set to false when a parent component already displays the dog's identity.
   */
  showDogHeader?: boolean
}

// ─── Component ────────────────────────────────────────────────────────────────

export function ShareSniff({ dog, onClose, showDogHeader = true }: ShareSniffProps) {
  const [token, setToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)
  const [qrModalOpen, setQrModalOpen] = useState(false)

  useEffect(() => {
    fetch(`/api/dogs/${dog.id}/invite`)
      .then(r => r.json() as Promise<{ token: string }>)
      .then(d => setToken(d.token))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [dog.id])

  const inviteUrl = token ? `${window.location.origin}/sniff/${token}` : null
  const qrSrc = inviteUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(inviteUrl)}`
    : null
  // Larger QR for the fullscreen modal
  const qrSrcLarge = inviteUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=${encodeURIComponent(inviteUrl)}`
    : null

  function handleCopy() {
    if (!inviteUrl) return
    navigator.clipboard.writeText(inviteUrl).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  // Request max brightness + wake lock when QR modal opens; release on close
  const openQrModal = useCallback(() => {
    setQrModalOpen(true)
    // Wake Lock — keeps screen on while showing QR
    if ('wakeLock' in navigator) {
      (navigator as any).wakeLock.request('screen').catch(() => {})
    }
    // Experimental Screen Brightness API (Chrome 110+)
    if ('screen' in window && (screen as any).brightness !== undefined) {
      try { (screen as any).brightness = 1.0 } catch {}
    }
  }, [])

  const closeQrModal = useCallback(() => {
    setQrModalOpen(false)
    // Wake lock auto-releases when page loses visibility; brightness
    // resets on its own when the API handle is GC'd.
  }, [])

  return (
    <div className="p-4 bg-[color:var(--color-cloud)] rounded-xl border border-[color:var(--color-bone)] space-y-3">

      {/* Dog header (optional) + close button (optional) */}
      {(showDogHeader || onClose) && (
        <div className="flex items-center justify-between gap-2">
          {showDogHeader ? (
            <Link
              to="/dogs/$dogId"
              params={{ dogId: dog.id }}
              className="flex items-center gap-3 group min-w-0"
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
          ) : (
            <p className="text-sm font-semibold text-[color:var(--color-bark)] flex items-center gap-1 min-w-0 truncate">
              <Share2 size={14} aria-hidden className="shrink-0" />
              Share {dog.name}
            </p>
          )}

          {onClose && (
            <button
              onClick={onClose}
              aria-label="Close share panel"
              className="ml-auto shrink-0 flex items-center gap-1 text-xs text-[color:var(--color-mud)] hover:text-[color:var(--color-bark)] transition-colors"
            >
              <X size={12} aria-hidden /> Close
            </button>
          )}
        </div>
      )}

      {/* Content: link + QR */}
      {loading ? (
        <p className="text-xs text-[color:var(--color-mud)]">Getting link…</p>
      ) : inviteUrl ? (
        <>
          {/* Invite link */}
          <div>
            <p className="text-[10px] font-medium text-[color:var(--color-mud)] mb-1.5 flex items-center gap-1">
              <Share2 size={10} aria-hidden /> Invite link
            </p>
            <div className="flex items-center gap-2">
              <input
                readOnly
                aria-label="Invite link"
                value={inviteUrl}
                className="flex-1 min-w-0 px-2 py-1.5 text-base bg-white border border-[color:var(--color-bone)] rounded-lg text-[color:var(--color-bark)] truncate select-all"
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

          {/* QR code — tap to open fullscreen modal */}
          <div>
            <p className="text-[10px] font-medium text-[color:var(--color-mud)] mb-2">QR code</p>
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={openQrModal}
                className="relative group cursor-pointer rounded-lg border border-[color:var(--color-bone)] overflow-hidden"
                aria-label="Open QR code fullscreen"
              >
                <img
                  src={qrSrc!}
                  alt={`QR code to sniff ${dog.name}`}
                  width={90}
                  height={90}
                  className="block"
                />
                <span className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/10 transition-colors">
                  <Maximize2 size={16} className="text-white opacity-0 group-hover:opacity-80 transition-opacity drop-shadow" />
                </span>
              </button>
              <div className="flex-1 space-y-1.5">
                <p className="text-xs text-[color:var(--color-mud)] leading-relaxed">
                  Tap the QR to go fullscreen — share it at the park so new friends can sniff {dog.name}.
                </p>
              </div>
            </div>
          </div>
        </>
      ) : (
        <p className="text-xs text-red-500">Failed to load invite link.</p>
      )}

      {/* Fullscreen QR modal */}
      {qrModalOpen && qrSrcLarge && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white"
          role="dialog"
          aria-modal="true"
          aria-label={`QR code for ${dog.name}`}
        >
          <button
            type="button"
            onClick={closeQrModal}
            className="absolute top-4 right-4 flex items-center gap-1 px-3 py-2 text-sm text-[color:var(--color-mud)] hover:text-[color:var(--color-bark)] transition-colors"
            aria-label="Close QR modal"
          >
            <X size={18} aria-hidden /> Close
          </button>
          <img
            src={qrSrcLarge}
            alt={`QR code to sniff ${dog.name}`}
            className="w-[70vmin] h-[70vmin] max-w-[400px] max-h-[400px] rounded-2xl"
          />
          <p className="mt-4 text-sm text-[color:var(--color-mud)]">
            Scan to sniff <span className="font-semibold text-[color:var(--color-bark)]">{dog.name}</span>
          </p>
        </div>
      )}
    </div>
  )
}
