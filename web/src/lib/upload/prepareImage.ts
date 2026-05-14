// Client-side image preparation: canvas resize + EXIF GPS extraction.
// Must run BEFORE the canvas resize because drawImage → toBlob strips EXIF.
//
// Usage:
//   const prepared = await prepareImage(file, { maxDim: 2048, quality: 0.85 })
//   // prepared.blob  — resized JPEG ready for presign + PUT
//   // prepared.exifGps — GPS coords if EXIF was present, for FR18 verified visits

import exifr from 'exifr'

export interface PreparedImage {
  blob: Blob
  originalBytes: number
  resizedBytes: number
  /** Always 'image/jpeg' — canvas outputs JPEG regardless of input format */
  mediaType: 'image/jpeg'
  /** Populated when the original file carried GPS EXIF; undefined otherwise */
  exifGps?: { lat: number; lng: number }
}

/**
 * Resize an image file to ≤ maxDim on its longest edge and export as JPEG.
 * Extracts GPS EXIF from the original before resize (canvas strips it).
 *
 * @param file    Raw File from the picker or drag-drop
 * @param opts    maxDim (default 2048), quality (default 0.85)
 */
export async function prepareImage(
  file: File,
  opts: { maxDim?: number; quality?: number } = {},
): Promise<PreparedImage> {
  const maxDim = opts.maxDim ?? 2048
  const quality = opts.quality ?? 0.85

  // 1. Extract GPS EXIF BEFORE the resize — canvas toBlob always strips EXIF
  let exifGps: { lat: number; lng: number } | undefined
  try {
    const gps = await exifr.gps(file)
    if (gps?.latitude != null && gps?.longitude != null) {
      exifGps = { lat: gps.latitude, lng: gps.longitude }
    }
  } catch {
    // No EXIF or unreadable — proceed without GPS; FR18 falls back to manual pin
  }

  // 2. Decode image into a bitmap (works for JPEG, PNG, WebP, HEIC in most browsers)
  const imageBitmap = await createImageBitmap(file)
  const { width: w0, height: h0 } = imageBitmap

  // 3. Compute resize dimensions — only downscale; never upscale small images
  const scale = Math.min(1, maxDim / Math.max(w0, h0))
  const w = Math.round(w0 * scale)
  const h = Math.round(h0 * scale)

  // 4. Draw to off-screen canvas and export as JPEG
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')
  ctx.drawImage(imageBitmap, 0, 0, w, h)
  imageBitmap.close() // release GPU memory

  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('canvas.toBlob returned null'))),
      'image/jpeg',
      quality,
    )
  })

  return {
    blob,
    originalBytes: file.size,
    resizedBytes: blob.size,
    mediaType: 'image/jpeg',
    exifGps,
  }
}
