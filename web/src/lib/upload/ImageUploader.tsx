// Dumb component for image upload — wraps useImageUpload hook.
// Zero fetch/effect logic here; all behaviour lives in the hook.
//
// Common case:
//   <ImageUploader kind="avatar" initial={dog.photoUrl} onUploaded={({ photoUrl }) => save(photoUrl)} />
//
// Power case (headless):
//   const upload = useImageUpload({ kind: 'avatar', onUploaded: ... })
//   return <div onClick={upload.select}>...</div>
//
// Custom slots:
//   <ImageUploader kind="post" Idle={MyIdleWidget} Done={MyDoneWidget} onUploaded={...} />

import { useState, useCallback } from 'react'
import { Camera, AlertTriangle } from 'lucide-react'
import { useImageUpload } from './useImageUpload'
import type { UploadConfig } from './types'

// ─── Slot prop shapes ─────────────────────────────────────────────────────────

export interface IdleSlotProps {
  onSelect: () => void
  onDrop: (file: File) => void
  initial?: string
  optional?: boolean
}

export interface UploadingSlotProps {
  /** 0–1 */
  progress: number
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface ModeratingSlotProps {}

export interface ErrorSlotProps {
  message: string
  onRetry: () => void
}

export interface DoneSlotProps {
  photoUrl: string
  /** Local blob URL created from the resized blob — use as `src` for immediate display.
   *  Falls back to `photoUrl` when absent. Revoked automatically on reset/unmount. */
  localUrl?: string
  onReset: () => void
}

// ─── ImageUploader props ──────────────────────────────────────────────────────

export interface ImageUploaderProps extends UploadConfig {
  /** Existing photo URL to show in idle state as a preview */
  initial?: string
  /** Override idle slot */
  Idle?: React.ComponentType<IdleSlotProps>
  /** Override uploading slot */
  Uploading?: React.ComponentType<UploadingSlotProps>
  /** Override moderating slot (Wake B) */
  Moderating?: React.ComponentType<ModeratingSlotProps>
  /** Override error slot */
  Error?: React.ComponentType<ErrorSlotProps>
  /** Override done slot */
  Done?: React.ComponentType<DoneSlotProps>
}

// ─── Main component ───────────────────────────────────────────────────────────

export function ImageUploader({
  kind,
  optional,
  onUploaded,
  initial,
  Idle: IdleSlot = DefaultIdle,
  Uploading: UploadingSlot = DefaultUploading,
  Moderating: ModeratingSlot = DefaultModerating,
  Error: ErrorSlot = DefaultError,
  Done: DoneSlot = DefaultDone,
}: ImageUploaderProps) {
  const upload = useImageUpload({ kind, optional, onUploaded })

  switch (upload.state.status) {
    case 'idle':
      return (
        <IdleSlot
          onSelect={upload.select}
          onDrop={upload.pickFile}
          initial={initial}
          optional={optional}
        />
      )
    case 'uploading':
      return <UploadingSlot progress={upload.state.progress} />
    case 'moderating':
      return <ModeratingSlot />
    case 'error':
      return <ErrorSlot message={upload.state.error} onRetry={upload.reset} />
    case 'done':
      return <DoneSlot photoUrl={upload.state.photoUrl} localUrl={upload.state.localUrl} onReset={upload.reset} />
  }
}

// ─── Default slots ────────────────────────────────────────────────────────────

function DefaultIdle({ onSelect, onDrop, initial, optional }: IdleSlotProps) {
  const [isDragging, setIsDragging] = useState(false)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    // Only clear if leaving the container, not a child element
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragging(false)
    }
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)
      const file = e.dataTransfer.files[0]
      if (file) onDrop(file)
    },
    [onDrop],
  )

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Upload photo"
      onClick={onSelect}
      onKeyDown={(e) => e.key === 'Enter' || e.key === ' ' ? onSelect() : undefined}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={[
        'relative flex flex-col items-center justify-center',
        'w-full aspect-square rounded-xl border-2 border-dashed',
        'cursor-pointer select-none transition-colors',
        isDragging
          ? 'border-amber-500 bg-amber-50'
          : 'border-stone-300 bg-stone-50 hover:border-stone-400 hover:bg-stone-100',
      ].join(' ')}
    >
      {initial ? (
        <>
          <img
            src={initial}
            alt="Current photo"
            className="absolute inset-0 h-full w-full rounded-xl object-cover opacity-60"
          />
          <div className="relative z-10 flex flex-col items-center gap-1 text-stone-600">
            <Camera size={28} />
            <span className="text-sm font-medium">Replace photo</span>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center gap-1 text-stone-500">
          <Camera size={32} />
          <span className="text-sm font-medium">
            {isDragging ? 'Drop it!' : 'Tap to upload'}
          </span>
          <span className="text-xs text-stone-400">JPEG, PNG, or WebP</span>
          {optional && (
            <span className="mt-1 text-xs text-stone-400">optional</span>
          )}
        </div>
      )}
    </div>
  )
}

function DefaultUploading({ progress }: UploadingSlotProps) {
  const pct = Math.round(progress * 100)
  return (
    <div
      className="flex w-full aspect-square flex-col items-center justify-center gap-3 rounded-xl border-2 border-stone-200 bg-stone-50"
      aria-live="polite"
      aria-label={`Uploading ${pct}%`}
    >
      <span className="text-3xl" aria-hidden>🐾</span>
      <div className="w-3/4">
        <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200">
          <div
            className="h-full rounded-full bg-amber-500 transition-all duration-100"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
      <span className="text-sm font-medium text-stone-500">{pct}%</span>
    </div>
  )
}

function DefaultModerating(_props: ModeratingSlotProps) {
  return (
    <div
      className="flex w-full aspect-square flex-col items-center justify-center gap-3 rounded-xl border-2 border-stone-200 bg-stone-50"
      aria-live="polite"
      aria-label="Checking photo"
    >
      <span className="animate-spin text-3xl" aria-hidden>🐾</span>
      <span className="text-sm font-medium text-stone-500">Checking…</span>
    </div>
  )
}

function DefaultError({ message, onRetry }: ErrorSlotProps) {
  return (
    <div
      className="flex w-full aspect-square flex-col items-center justify-center gap-3 rounded-xl border-2 border-red-200 bg-red-50"
      aria-live="assertive"
    >
      <AlertTriangle size={32} className="text-red-500" />
      <p className="max-w-[80%] text-center text-sm text-red-600">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-lg bg-red-100 px-4 py-1.5 text-sm font-medium text-red-700 hover:bg-red-200 transition-colors"
      >
        Try again
      </button>
    </div>
  )
}

function DefaultDone({ photoUrl, localUrl, onReset }: DoneSlotProps) {
  return (
    <div className="relative w-full aspect-square rounded-xl overflow-hidden">
      <img
        src={localUrl ?? photoUrl}
        alt="Uploaded photo"
        className="h-full w-full object-cover"
      />
      <button
        type="button"
        onClick={onReset}
        aria-label="Remove photo"
        className={[
          'absolute top-2 right-2',
          'flex h-7 w-7 items-center justify-center',
          'rounded-full bg-black/60 text-white text-xs',
          'hover:bg-black/80 transition-colors',
        ].join(' ')}
      >
        ✕
      </button>
    </div>
  )
}
