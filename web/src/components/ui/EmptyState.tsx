// EmptyState — centered placeholder for empty sections/pages.
// Slots: icon (muted, centered), title (required), body (muted), action (button / link).

import { type ReactNode } from 'react'
import { clsx } from 'clsx'

interface EmptyStateProps {
  icon?: ReactNode
  title: string
  body?: string
  action?: ReactNode
  /** Adds dashed-border box styling — matches the inline bordered empty-state pattern. */
  bordered?: boolean
  className?: string
}

export function EmptyState({ icon, title, body, action, bordered = false, className }: EmptyStateProps) {
  return (
    <div className={clsx(
      'text-center py-16 px-4',
      bordered && 'border-2 border-dashed border-[color:var(--color-bone)] rounded-2xl',
      className,
    )}>
      {icon && (
        <div className="flex justify-center mb-3 text-[color:var(--color-mud)]" aria-hidden>
          {icon}
        </div>
      )}
      <p className="font-semibold text-[color:var(--color-bark)] mb-1">{title}</p>
      {body && (
        <p className="text-sm text-[color:var(--color-mud)] max-w-xs mx-auto">{body}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
