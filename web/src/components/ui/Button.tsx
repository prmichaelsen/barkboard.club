// Button — primary, secondary, and ghost variants in sm/md sizes.
// Wraps <button> — forwards all native button attributes.
// loading prop replaces children with "Loading…" and disables interaction.

import { type ButtonHTMLAttributes, type ReactNode } from 'react'
import { clsx } from 'clsx'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost'
export type ButtonSize = 'sm' | 'md'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  children: ReactNode
}

const variantMap: Record<ButtonVariant, string> = {
  primary:
    'bg-[color:var(--color-paw)] text-white font-semibold hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[color:var(--color-paw)]',
  secondary:
    'border border-[color:var(--color-bone)] text-[color:var(--color-mud)] font-medium hover:bg-[color:var(--color-cloud)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[color:var(--color-bone)]',
  ghost:
    'text-[color:var(--color-paw)] font-medium hover:underline transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[color:var(--color-paw)]',
}

const sizeMap: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-5 py-2 text-sm',
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading

  return (
    <button
      disabled={isDisabled}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-full',
        variantMap[variant],
        sizeMap[size],
        isDisabled && 'opacity-50 cursor-not-allowed',
        className
      )}
      {...props}
    >
      {loading ? <span aria-live="polite">Loading…</span> : children}
    </button>
  )
}
