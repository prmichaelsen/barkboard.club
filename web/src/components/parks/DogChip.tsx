// DogChip — avatar pill linking to a dog's profile page.
// Used in ParkHeatmapSection (here-now + heading-over lists).

import { Link } from '@tanstack/react-router'
import { DogSilhouette } from '~/components/icons'

export interface HeatmapDog {
  id: string
  name: string
  breed: string | null
  photo_url: string | null
  bio: string | null
  eta_label: string
  arrived_at: number
}

export function DogChip({ dog }: { dog: HeatmapDog }) {
  return (
    <Link
      to="/dogs/$dogId"
      params={{ dogId: dog.id }}
      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] hover:border-[color:var(--color-paw)]/40 transition-colors group"
    >
      {dog.photo_url ? (
        <img
          src={dog.photo_url}
          alt={dog.name}
          className="w-6 h-6 rounded-full object-cover border border-[color:var(--color-bone)]"
        />
      ) : (
        <span className="w-6 h-6 rounded-full bg-[color:var(--color-bone)] flex items-center justify-center">
          <DogSilhouette size={14} className="text-[color:var(--color-mud)]" />
        </span>
      )}
      <span className="text-sm font-semibold text-[color:var(--color-bark)] group-hover:text-[color:var(--color-paw)] transition-colors">
        {dog.name}
      </span>
      {dog.breed && (
        <span className="text-xs text-[color:var(--color-mud)] hidden sm:inline">
          {dog.breed}
        </span>
      )}
    </Link>
  )
}
