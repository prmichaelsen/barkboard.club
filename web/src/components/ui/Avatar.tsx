// Avatar — circular image with fallback initial on --color-bark background.
// Domain-agnostic: no app types. src failures fall back gracefully via onError hook.

import { useState } from 'react'
import { clsx } from 'clsx'

export type AvatarSize = 'sm' | 'md' | 'lg'

interface AvatarProps {
  /** Image URL. If null/undefined, shows fallback. */
  src?: string | null
  /** Single character (or short string) to show when src is absent or errored. */
  fallback: string
  size?: AvatarSize
  className?: string
  alt?: string
}

const sizeMap: Record<AvatarSize, string> = {
  sm: 'w-8 h-8 text-xs',   // 32px
  md: 'w-12 h-12 text-sm', // 48px
  lg: 'w-20 h-20 text-xl', // 80px
}

export function Avatar({ src, fallback, size = 'md', className, alt }: AvatarProps) {
  const [errored, setErrored] = useState(false)
  const showImage = !!src && !errored

  return (
    <div
      className={clsx(
        'rounded-full bg-[color:var(--color-bark)] flex items-center justify-center overflow-hidden shrink-0',
        sizeMap[size],
        className
      )}
    >
      {showImage ? (
        <img
          src={src}
          alt={alt ?? fallback}
          className="w-full h-full object-cover"
          onError={() => setErrored(true)}
        />
      ) : (
        <span
          aria-hidden
          className="font-semibold text-[color:var(--color-cloud)] select-none leading-none"
        >
          {fallback.charAt(0).toUpperCase()}
        </span>
      )}
    </div>
  )
}
