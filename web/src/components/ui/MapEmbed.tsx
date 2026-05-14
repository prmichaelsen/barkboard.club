// MapEmbed — generic map iframe embed primitive.
// Accepts any embed-compatible URL (e.g. coordinate-based Google Maps embed URLs).
// Returns null when url is falsy — callers need not guard externally.
// a11y: iframe title + aria-label from `label` prop.
// No API key required when used with coordinate-based Maps URLs (?output=embed).

export interface MapEmbedProps {
  /** The embed src URL. Component returns null when falsy. */
  url: string | null | undefined
  /** Accessible title for the iframe. Defaults to 'Map embed'. */
  label?: string
}

export function MapEmbed({ url, label }: MapEmbedProps) {
  if (!url) return null

  const title = label ?? 'Map embed'

  return (
    <div className="relative w-full rounded-xl overflow-hidden border border-[color:var(--color-bone)] aspect-video">
      <iframe
        src={url}
        title={title}
        aria-label={title}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full border-0"
      />
    </div>
  )
}
