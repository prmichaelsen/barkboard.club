// Badge — achievement/status badge with icon, label, optional date + caption.
// Domain-agnostic: accepts any ReactNode icon. Used by FR19 achievement cards.
// Size: compact layout — 48px icon area, label + metadata to the right.

import { type ReactNode } from 'react'
import { clsx } from 'clsx'

interface BadgeProps {
  /** Any ReactNode icon (e.g. <Flame size={28} />) */
  icon: ReactNode
  /** Primary label, e.g. "7-Day Streak" */
  label: string
  /** Optional date string, e.g. "May 14" */
  date?: string
  /** Optional secondary caption, e.g. "with Bella at Papago" */
  caption?: string
  className?: string
}

export function Badge({ icon, label, date, caption, className }: BadgeProps) {
  return (
    <div
      className={clsx(
        'flex items-center gap-3 rounded-xl bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] px-3 py-2.5',
        className
      )}
    >
      {/* Icon area — 48px wide, centered */}
      <div
        className="w-12 h-12 flex items-center justify-center shrink-0 text-[color:var(--color-forest)]"
        aria-hidden
      >
        {icon}
      </div>

      {/* Text content */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-[color:var(--color-bark)] truncate">
          {label}
        </p>
        {date && (
          <p className="text-xs text-[color:var(--color-mud)]">{date}</p>
        )}
        {caption && (
          <p className="text-xs text-[color:var(--color-mud)] opacity-70 truncate">
            {caption}
          </p>
        )}
      </div>
    </div>
  )
}
