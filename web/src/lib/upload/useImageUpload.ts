// Headless hook for image upload — FR11/FR12 primitive.
// Owns all state + side effects; zero JSX.
//
// Wake A flow: idle → uploading (with progress) → done
// Wake B extension: idle → uploading → moderating → done (EXIF + Haiku moderation)
//
// Consumers:
//   const upload = useImageUpload({ kind: 'avatar', onUploaded: ({ photoUrl }) => save(photoUrl) })
//   upload.select()      // opens file picker
//   upload.pickFile(f)   // drag-drop entry
//   upload.reset()       // back to idle

import { useState, useRef, useCallback, useEffect } from 'react'
import type { UploadConfig, UploadState } from './types'
import { KIND_CONFIG } from './types'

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

      // Client-side validation — fast fail before any network call
      if (!cfg.allowedMimes.includes(file.type)) {
        setState({
          status: 'error',
          error: `File type not allowed. Upload a JPEG, PNG, or WebP image.`,
        })
        return
      }
      if (file.size > cfg.maxSizeBytes) {
        const maxMB = cfg.maxSizeBytes / 1024 / 1024
        setState({ status: 'error', error: `File too large (max ${maxMB}MB).` })
        return
      }

      setState({ status: 'uploading', progress: 0 })

      try {
        // Step 1: Get Worker-issued upload token + final photo URL
        const presignRes = await fetch('/api/photos/upload-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contentType: file.type, sizeBytes: file.size }),
        })
        if (!presignRes.ok) {
          const err = (await presignRes.json().catch(() => ({}))) as { error?: string }
          setState({ status: 'error', error: err.error ?? 'Could not start upload.' })
          return
        }
        const { uploadUrl, photoUrl } = (await presignRes.json()) as {
          uploadUrl: string
          photoUrl: string
        }

        // Step 2: PUT file to the Worker proxy (with XHR for progress events)
        await uploadWithProgress(file, uploadUrl, (progress) => {
          setState({ status: 'uploading', progress })
        })

        // TODO(Wake B): wire EXIF extract (api/extract-exif.ts) here, then
        //   setState({ status: 'moderating' })
        //   wire Haiku moderation (api/moderate.ts) here, fail-closed

        const result: { photoUrl: string; exif?: { lat: number; lng: number } } = { photoUrl }
        setState({ status: 'done', ...result })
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
    setState({ status: 'idle' })
  }, [])

  return { state, select, pickFile, reset }
}

// ─── XHR upload helper ───────────────────────────────────────────────────────

/**
 * PUTs `file` to `uploadUrl` with real progress events.
 * Resolves when the server returns 2xx; rejects on network error or 4xx/5xx.
 */
function uploadWithProgress(
  file: File,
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
