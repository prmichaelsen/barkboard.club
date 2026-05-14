// LockedRebarkCard — shown when the viewer has no mutual sniff with the
// original bark's author. Renders avatar + name + Sniff CTA only;
// no post text, photo, or counts (privacy gate, FR17).

import { Link } from '@tanstack/react-router'
import { DogSilhouette } from '~/components/icons'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface LockedDog {
  id: string
  name: string
  photo_url: string | null
}

export interface LockedRebarkCardProps {
  dog: LockedDog
}

// ─── Component ────────────────────────────────────────────────────────────────

export function LockedRebarkCard({ dog }: LockedRebarkCardProps) {
  return (
    <div className="flex items-center gap-3 border border-dashed border-[color:var(--color-bone)] rounded-xl p-3 bg-[color:var(--color-cloud)]/50">
      {/* Avatar */}
      <div className="w-8 h-8 rounded-full bg-[color:var(--color-bone)] overflow-hidden flex items-center justify-center shrink-0">
        {dog.photo_url ? (
          <img src={dog.photo_url} alt={dog.name} className="w-full h-full object-cover" />
        ) : (
          <DogSilhouette size={18} aria-hidden />
        )}
      </div>

      {/* Name + lock label */}
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-[color:var(--color-bark)] truncate">{dog.name}</p>
        <p className="text-[10px] text-[color:var(--color-mud)] opacity-60">
          sniff {dog.name} to read this bark
        </p>
      </div>

      {/* Sniff CTA */}
      <Link
        to="/dogs/$dogId"
        params={{ dogId: dog.id }}
        className="shrink-0 text-xs px-3 py-1.5 rounded-full bg-[color:var(--color-paw)] text-white font-semibold hover:opacity-90 transition-opacity"
      >
        Sniff {dog.name}
      </Link>
    </div>
  )
}
