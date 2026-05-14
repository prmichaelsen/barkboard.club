// Upload primitives — shared types for useImageUpload hook + ImageUploader component.
// Wake A: types + hook + component.
// Wake B: SRP server functions (presign.ts, extract-exif.ts, moderate.ts) wired in.

export type UploadKind = 'avatar' | 'post' | 'report'

export type UploadState =
  | { status: 'idle' }
  | { status: 'uploading'; progress: number }
  | { status: 'moderating' }
  | { status: 'done'; photoUrl: string; localUrl?: string; exif?: { lat: number; lng: number } }
  | { status: 'error'; error: string }

export interface UploadConfig {
  kind: UploadKind
  /** If true, the upload is optional — component renders a skip affordance */
  optional?: boolean
  onUploaded?: (result: { photoUrl: string; exif?: { lat: number; lng: number } }) => void
}

export type ModerationStrictness = 'strict' | 'lenient'

export interface KindConfig {
  maxSizeBytes: number
  allowedMimes: string[]
  /** Tunable per surface — report uploads may show distressed scenes */
  moderationStrictness: ModerationStrictness
}

export const KIND_CONFIG: Record<UploadKind, KindConfig> = {
  avatar: {
    maxSizeBytes: 5 * 1024 * 1024, // 5 MB
    allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
    moderationStrictness: 'strict',
  },
  post: {
    maxSizeBytes: 5 * 1024 * 1024, // 5 MB
    allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
    moderationStrictness: 'strict',
  },
  report: {
    // reports may show distressed scenes (flooding, aggressive dog warning) — lenient
    maxSizeBytes: 5 * 1024 * 1024,
    allowedMimes: ['image/jpeg', 'image/png', 'image/webp'],
    moderationStrictness: 'lenient',
  },
}
