// Server function: extract GPS coordinates from an uploaded photo's EXIF data.
// Best-effort — returns null when EXIF is absent or GPS is stripped (common on iOS).
//
// Known caveat: iOS photo-sharing pipelines strip EXIF for privacy.
// Most uploads will return null; that's expected and fine. EXIF GPS is a
// bonus signal for DR19 verified visits, not the primary verification path.

import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import exifr from 'exifr'

const ExifInput = z.object({
  photoUrl: z.string().url(),
})

export interface ExifResult {
  lat: number
  lng: number
}

/**
 * Plain (non-server-fn) utility: fetch a photo URL and extract GPS from EXIF.
 * Safe to import in both TanStack server functions and raw CF Worker handlers.
 * Returns null when EXIF is absent, GPS is stripped, or the fetch fails.
 */
export async function extractExifGpsFromUrl(photoUrl: string): Promise<ExifResult | null> {
  try {
    const response = await fetch(photoUrl)
    if (!response.ok) return null

    const buffer = await response.arrayBuffer()
    // exifr.gps() is optimised specifically for GPS extraction — faster than full parse
    const gps = await exifr.gps(new Uint8Array(buffer))
    if (gps?.latitude != null && gps?.longitude != null) {
      return { lat: gps.latitude, lng: gps.longitude }
    }
    return null
  } catch {
    // Fail gracefully — EXIF extraction is optional, never blocks the upload
    return null
  }
}

export const extractExif = createServerFn({ method: 'POST' })
  .inputValidator(ExifInput)
  .handler(async ({ data }): Promise<ExifResult | null> => {
    return extractExifGpsFromUrl(data.photoUrl)
  })
