// Avatar — circular photo with initials fallback.
// Domain-agnostic: no app types. src failures fall back via onError hook.

import { useState } from 'react'
import { clsx } from 'clsx'

export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl'

interface AvatarProps {
  /** Image URL. If null/undefined/errored, shows fallback initial. */
  src?: string | null
  /** Used for initials fallback and aria-label. */
  name: string
  size?: AvatarSize
  className?: string
}

const sizeMap: Record<AvatarSize, string> = {
  sm: 'w-8 h-8 text-xs',     // 32px
  md: 'w-12 h-12 text-sm',   // 48px
  lg: 'w-16 h-16 text-base', // 64px
  xl: 'w-24 h-24 text-xl',   // 96px
}

export function Avatar({ src, name, size = 'md', className }: AvatarProps) {
  const [errored, setErrored] = useState(false)
  const showImage = !!src && !errored

  return (
    <div
      className={clsx(
        'rounded-full flex items-center justify-center overflow-hidden shrink-0',
        'ring-1 ring-[color:var(--color-bone)]',
        showImage ? 'bg-transparent' : 'bg-[color:var(--color-mud)]',
        sizeMap[size],
        className
      )}
      aria-label={name}
    >
      {showImage ? (
        <img
          src={src}
          alt={name}
          className="w-full h-full object-cover"
          onError={() => setErrored(true)}
        />
      ) : (
        <span
          aria-hidden
          className="font-semibold text-[color:var(--color-cloud)] select-none leading-none"
        >
          {name.charAt(0).toUpperCase()}
        </span>
      )}
    </div>
  )
}
