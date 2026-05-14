// Badge — pill label with optional icon and variant colors.
// Domain-agnostic: no app types. Use for park feature tags, achievement tiers, report labels.

import { type ReactNode } from 'react'
import { clsx } from 'clsx'

export type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info' | 'muted'
export type BadgeSize = 'sm' | 'md'

interface BadgeProps {
  label: string
  /** Optional lucide-react icon or custom SVG. Rendered at inline size. */
  icon?: ReactNode
  variant?: BadgeVariant
  size?: BadgeSize
  className?: string
}

const variantMap: Record<BadgeVariant, string> = {
  default: 'bg-[color:var(--color-bone)] text-[color:var(--color-bark)]',
  success: 'bg-[color:var(--color-clover)] text-[color:var(--color-bark)]',
  warning: 'bg-[color:var(--color-fur)] text-[color:var(--color-amber)]',
  danger:  'bg-[color:var(--color-fur)] text-[color:var(--color-amber)] ring-1 ring-[color:var(--color-amber)]',
  info:    'bg-[color:var(--color-sky)]/10 text-[color:var(--color-sky)]',
  muted:   'bg-[color:var(--color-cloud)] text-[color:var(--color-mud)] ring-1 ring-[color:var(--color-bone)]',
}

const sizeMap: Record<BadgeSize, string> = {
  sm: 'px-2.5 py-0.5 text-xs gap-1',
  md: 'px-3 py-1 text-sm gap-1.5',
}

export function Badge({ label, icon, variant = 'default', size = 'sm', className }: BadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full font-medium',
        variantMap[variant],
        sizeMap[size],
        className
      )}
    >
      {icon && <span aria-hidden className="shrink-0 flex items-center">{icon}</span>}
      {label}
    </span>
  )
}
