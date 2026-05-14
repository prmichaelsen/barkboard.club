// Spinner — accessible animated loading indicator.
// Sizes: sm (16px), md (24px), lg (40px).

import { clsx } from 'clsx'

export type SpinnerSize = 'sm' | 'md' | 'lg'

const sizeMap: Record<SpinnerSize, string> = {
  sm: 'w-4 h-4 border-2',
  md: 'w-6 h-6 border-2',
  lg: 'w-10 h-10 border-[3px]',
}

interface SpinnerProps {
  size?: SpinnerSize
  className?: string
}

export function Spinner({ size = 'md', className }: SpinnerProps) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={clsx(
        'inline-block rounded-full border-[color:var(--color-bone)] border-t-[color:var(--color-paw)] animate-spin',
        sizeMap[size],
        className,
      )}
    />
  )
}
