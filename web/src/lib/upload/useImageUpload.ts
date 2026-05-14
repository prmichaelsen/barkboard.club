// Headless hook for image upload — FR11/FR12 + DR19 primitive.
// Owns all state + side effects; zero JSX.
//
// Upload flow: idle → uploading (with XHR progress) → moderating (EXIF + Haiku) → done
//
// Consumers:
//   const upload = useImageUpload({ kind: 'avatar', onUploaded: ({ photoUrl }) => save(photoUrl) })
//   upload.select()      // opens file picker
//   upload.pickFile(f)   // drag-drop entry
//   upload.reset()       // back to idle

import { useState, useRef, useCallback, useEffect } from 'react'
import type { UploadConfig, UploadState } from './types'
import { KIND_CONFIG } from './types'
import { presign } from './api/presign'
import { extractExif } from './api/extract-exif'
import { moderate } from './api/moderate'
import { prepareImage } from './prepareImage'

export interface UseImageUploadReturn {
  state: UploadState
  /** Opens the native file picker */
  select(): void
  /** For drag-drop: call with the dropped File directly */
  pickFile(file: File): void
  /** Resets state to idle (does not cancel an in-flight upload) */
  reset(): void
}

export function useImageUpload(config: UploadConfig): UseImageUploadReturn {
  const { kind } = config

  const [state, setState] = useState<UploadState>({ status: 'idle' })

  // Keep onUploaded in a ref so the upload closure never goes stale
  const onUploadedRef = useRef(config.onUploaded)
  useEffect(() => {
    onUploadedRef.current = config.onUploaded
  }, [config.onUploaded])

  // Track local blob URL so we can revoke it when done
  const localUrlRef = useRef<string | null>(null)

  // Revoke object URL on unmount
  useEffect(() => {
    return () => {
      if (localUrlRef.current) {
        URL.revokeObjectURL(localUrlRef.current)
        localUrlRef.current = null
      }
    }
  }, [])

  // Lazy hidden file input — created once, destroyed on unmount
  const inputRef = useRef<HTMLInputElement | null>(null)
  // uploadRef holds the current upload fn so the input's change handler stays current
  const uploadRef = useRef<(file: File) => void>(() => {})

  useEffect(() => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = KIND_CONFIG[kind].allowedMimes.join(',')
    input.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none'
    input.setAttribute('aria-hidden', 'true')
    input.addEventListener('change', () => {
      const file = input.files?.[0]
      if (file) {
        uploadRef.current(file)
        input.value = '' // reset so same file can be re-selected
      }
    })
    document.body.appendChild(input)
    inputRef.current = input
    return () => {
      document.body.removeChild(input)
      inputRef.current = null
    }
  }, [kind])

  // Core upload function
  const upload = useCallback(
    async (file: File) => {
      const cfg = KIND_CONFIG[kind]

      // Client-side MIME check — fast fail before canvas decode + network call.
      // Size is not checked here: prepareImage resizes before upload so any
      // phone-sized photo (6–20MB) is fine; presign validates the post-resize blob.
      if (!cfg.allowedMimes.includes(file.type)) {
        setState({
          status: 'error',
          error: `File type not allowed. Upload a JPEG, PNG, or WebP image.`,
        })
        return
      }

      setState({ status: 'uploading', progress: 0 })

      try {
        // Step 1: Resize image client-side + extract GPS EXIF before canvas strips it.
        // Keeps R2 objects small, guarantees Anthropic stays under 5MB, speeds mobile uploads.
        const prepared = await prepareImage(file, { maxDim: 2048, quality: 0.85 })

        // Create an object URL from the resized blob for immediate local preview.
        // The R2 public URL may not be accessible right away (propagation delay or
        // misconfigured public access) — the local blob is always available.
        if (localUrlRef.current) URL.revokeObjectURL(localUrlRef.current)
        const localUrl = URL.createObjectURL(prepared.blob)
        localUrlRef.current = localUrl

        // Step 2: Get Worker-issued upload token + final photo URL
        const { uploadUrl, photoUrl } = await presign({
          data: { kind, contentType: prepared.mediaType, sizeBytes: prepared.resizedBytes },
        })

        // Step 3: PUT resized blob to the Worker proxy (with XHR for progress events)
        await uploadWithProgress(prepared.blob, uploadUrl, (progress) => {
          setState({ status: 'uploading', progress })
        })

        // Step 4: Moderation (after R2 upload so server can fetch the URL)
        setState({ status: 'moderating' })

        // Moderation is fail-closed — reject if Haiku says unsafe.
        // Catch API errors separately to surface a user-friendly message instead
        // of the raw "Anthropic API error: HTTP 400" that would otherwise leak.
        const modResult = await moderate({
          data: { photoUrl, strictness: cfg.moderationStrictness },
        }).catch(() => null)
        if (!modResult) {
          setState({ status: 'error', error: "Couldn't check this image. Please try again." })
          return
        }
        if (!modResult.safe) {
          setState({
            status: 'error',
            error: modResult.reason ?? 'Photo not accepted. Try a different image.',
          })
          return
        }

        // GPS: prefer client-side extraction (done before canvas strips EXIF);
        // fall back to server-side extractExif for edge cases (direct API callers, etc.)
        const exif: { lat: number; lng: number } | undefined =
          prepared.exifGps ??
          (await extractExif({ data: { photoUrl } })
            .then((r) => (r?.lat != null && r?.lng != null ? { lat: r.lat, lng: r.lng } : undefined))
            .catch(() => undefined))

        const result: { photoUrl: string; exif?: { lat: number; lng: number } } = {
          photoUrl,
          ...(exif ? { exif } : {}),
        }
        setState({ status: 'done', ...result, localUrl })
        onUploadedRef.current?.(result)
      } catch (e) {
        setState({
          status: 'error',
          error: e instanceof Error ? e.message : 'Upload failed. Try again.',
        })
      }
    },
    [kind],
  )

  // Keep uploadRef current
  useEffect(() => {
    uploadRef.current = upload
  }, [upload])

  const select = useCallback(() => {
    inputRef.current?.click()
  }, [])

  const pickFile = useCallback(
    (file: File) => {
      upload(file)
    },
    [upload],
  )

  const reset = useCallback(() => {
    if (localUrlRef.current) {
      URL.revokeObjectURL(localUrlRef.current)
      localUrlRef.current = null
    }
    setState({ status: 'idle' })
  }, [])

  return { state, select, pickFile, reset }
}

// ─── XHR upload helper ───────────────────────────────────────────────────────

/**
 * PUTs `file` to `uploadUrl` with real progress events.
 * Accepts Blob (canvas output) or File; resolves on 2xx, rejects on error or 4xx/5xx.
 */
function uploadWithProgress(
  file: Blob,
  uploadUrl: string,
  onProgress: (fraction: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', uploadUrl)
    xhr.setRequestHeader('Content-Type', file.type)

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total)
    })

    xhr.addEventListener('load', () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(1)
        resolve()
      } else {
        reject(new Error(`Upload failed (HTTP ${xhr.status})`))
      }
    })

    xhr.addEventListener('error', () => reject(new Error('Upload network error')))
    xhr.addEventListener('abort', () => reject(new Error('Upload aborted')))

    xhr.send(file)
  })
}
