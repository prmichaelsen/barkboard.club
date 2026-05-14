// Card — generic surface container. White bg, rounded corners, bone border, subtle shadow.
// Accepts className for overrides (e.g. different padding, background).

import { type ReactNode } from 'react'
import { clsx } from 'clsx'

interface CardProps {
  className?: string
  children: ReactNode
}

export function Card({ className, children }: CardProps) {
  return (
    <div
      className={clsx(
        'bg-white rounded-2xl border border-[color:var(--color-bone)] shadow-sm p-4',
        className
      )}
    >
      {children}
    </div>
  )
}
