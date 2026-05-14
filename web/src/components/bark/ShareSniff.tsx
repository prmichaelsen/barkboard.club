// ShareSniff — canonical share-a-dog widget.
// Shows dog identity + invite link + QR code (tap → fullscreen modal w/ brightness boost).
//
// Canonical per decisions.yaml slug: sharesniff-consolidation (2026-05-14).
// Used on: Sniffs page (self-contained card) and My Dogs page (inline panel with close).
// Do NOT roll new share-sniff widgets — extend this one instead.
// See agent/patterns/sharesniff.md for usage guide.

import { useCallback, useEffect, useRef, useState } from 'react'
import { X, Share2, Copy, Check } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import * as Dialog from '@radix-ui/react-dialog'
import { DogSilhouette } from '~/components/icons'

// ─── Brightness + wake-lock helpers ─────────────────────────────────────────
// These are best-effort: graceful no-op on unsupported platforms.

async function requestWakeLock(): Promise<WakeLockSentinel | null> {
  try {
    if ('wakeLock' in navigator) {
      return await navigator.wakeLock.request('screen')
    }
  } catch {
    // Permission denied or not supported — no-op
  }
  return null
}

function releaseWakeLock(sentinel: WakeLockSentinel | null) {
  sentinel?.release().catch(() => {})
}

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

// ─── QR Fullscreen Modal ─────────────────────────────────────────────────────

function QrFullscreenModal({
  open,
  onOpenChange,
  qrSrc,
  dogName,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  qrSrc: string
  dogName: string
}) {
  const wakeLockRef = useRef<WakeLockSentinel | null>(null)

  useEffect(() => {
    if (!open) return

    // Request wake lock to keep screen on
    requestWakeLock().then(sentinel => {
      wakeLockRef.current = sentinel
    })

    return () => {
      releaseWakeLock(wakeLockRef.current)
      wakeLockRef.current = null
    }
  }, [open])

  // Use larger QR for the fullscreen view
  const fullscreenQrSrc = qrSrc.replace('size=180x180', 'size=480x480')

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        {/* Full black backdrop for max contrast / scannability */}
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black" />
        <Dialog.Content
          className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6"
          aria-label={`Fullscreen QR code for ${dogName}`}
        >
          {/* Close button — top right, white on black */}
          <Dialog.Close asChild>
            <button
              aria-label="Close QR modal"
              className="absolute top-4 right-4 text-white/80 hover:text-white transition-colors p-2"
            >
              <X size={24} aria-hidden />
            </button>
          </Dialog.Close>

          {/* QR image — centered, large, white bg for scanners */}
          <div className="bg-white rounded-2xl p-4 shadow-2xl">
            <img
              src={fullscreenQrSrc}
              alt={`QR code to sniff ${dogName}`}
              width={280}
              height={280}
              className="block"
            />
          </div>

          {/* Helper text */}
          <p className="mt-4 text-white/70 text-sm text-center">
            Tap anywhere or press close to dismiss
          </p>
          <p className="mt-1 text-white/40 text-xs text-center">
            Hold your phone up so friends can scan 🐾
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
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

  const handleCopy = useCallback(() => {
    if (!inviteUrl) return
    navigator.clipboard.writeText(inviteUrl).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }, [inviteUrl])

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
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="group cursor-pointer rounded-lg border border-[color:var(--color-bone)] hover:border-[color:var(--color-paw)] transition-colors relative overflow-hidden"
              aria-label={`Open fullscreen QR code for ${dog.name}`}
            >
              <img
                src={qrSrc!}
                alt={`QR code to sniff ${dog.name}`}
                width={90}
                height={90}
                className="block rounded-lg"
              />
              <span className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/10 transition-colors">
                <span className="text-[10px] text-white opacity-0 group-hover:opacity-100 font-medium transition-opacity drop-shadow">
                  Tap to enlarge
                </span>
              </span>
            </button>
            <p className="text-xs text-[color:var(--color-mud)] leading-relaxed mt-1.5">
              Tap QR to go fullscreen — hold up for friends to scan.
            </p>
          </div>

          {/* Fullscreen QR modal */}
          <QrFullscreenModal
            open={qrModalOpen}
            onOpenChange={setQrModalOpen}
            qrSrc={qrSrc!}
            dogName={dog.name}
          />
        </>
      ) : (
        <p className="text-xs text-red-500">Failed to load invite link.</p>
      )}
    </div>
  )
}
