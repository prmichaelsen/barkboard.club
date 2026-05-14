// FeatureBadges — pill row of active park amenity features.
// Parses features JSON blob; renders only truthy entries.

import type { ComponentType } from 'react'
import { Shield, Dog, Droplets, Sun, Car, Armchair, Building2, Trees } from 'lucide-react'

type IconComponent = ComponentType<{ size?: number; className?: string }>

const FEATURE_META: Record<string, { Icon: IconComponent; label: string }> = {
  fenced:          { Icon: Shield,    label: 'Fenced' },
  leash_off:       { Icon: Dog,       label: 'Off-leash' },
  water:           { Icon: Droplets,  label: 'Water' },
  shade:           { Icon: Trees,     label: 'Shade' },
  lighting:        { Icon: Sun,       label: 'Lit' },
  parking:         { Icon: Car,       label: 'Parking' },
  benches:         { Icon: Armchair,  label: 'Benches' },
  small_dog_area:  { Icon: Dog,       label: 'Small dog area' },
  restrooms:       { Icon: Building2, label: 'Restrooms' },
}

export function FeatureBadges({ featuresJson }: { featuresJson: string | null | undefined }) {
  if (!featuresJson) return null
  let parsed: Record<string, boolean> = {}
  try {
    parsed = JSON.parse(featuresJson) as Record<string, boolean>
  } catch {
    return null
  }
  const active = Object.entries(parsed).filter(([, v]) => v === true)
  if (active.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1.5 mt-2">
      {active.map(([key]) => {
        const meta = FEATURE_META[key]
        if (!meta) return null
        const { Icon, label } = meta
        return (
          <span
            key={key}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[color:var(--color-bone)]/60 text-[color:var(--color-bark)] border border-[color:var(--color-bone)]"
          >
            <Icon size={11} />
            {label}
          </span>
        )
      })}
    </div>
  )
}
