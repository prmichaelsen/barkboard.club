// LoadingState — inline text loading indicator matching the existing route pattern.
// Use Spinner for full-page loads; LoadingState for section-level inline loads.

import { clsx } from 'clsx'

export type LoadingStateSize = 'sm' | 'md'

const sizeMap: Record<LoadingStateSize, string> = {
  sm: 'py-6',
  md: 'py-16',
}

interface LoadingStateProps {
  size?: LoadingStateSize
  className?: string
}

export function LoadingState({ size = 'md', className }: LoadingStateProps) {
  return (
    <p
      aria-live="polite"
      className={clsx(
        'text-sm text-[color:var(--color-mud)] text-center',
        sizeMap[size],
        className,
      )}
    >
      Loading…
    </p>
  )
}
