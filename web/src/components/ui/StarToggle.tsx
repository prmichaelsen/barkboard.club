// StarToggle — park favorite toggle button.
// Ghost-style icon button; no border/background chrome.

import { Star } from 'lucide-react'
import { clsx } from 'clsx'

export interface StarToggleProps {
  favorited: boolean
  onToggle: () => void
  loading?: boolean
  size?: 'sm' | 'md'
  className?: string
}

const sizeMap = { sm: 16, md: 20 } as const

export function StarToggle({ favorited, onToggle, loading = false, size = 'md', className }: StarToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={loading}
      aria-label={favorited ? 'Remove from favorites' : 'Add to favorites'}
      aria-pressed={favorited}
      className={clsx(
        'inline-flex items-center justify-center transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-paw)]/40 rounded',
        loading && 'opacity-40 pointer-events-none',
        className,
      )}
    >
      <Star
        size={sizeMap[size]}
        aria-hidden
        className={favorited ? 'text-amber-400' : 'text-[color:var(--color-mud)]'}
        fill={favorited ? 'currentColor' : 'none'}
      />
    </button>
  )
}
