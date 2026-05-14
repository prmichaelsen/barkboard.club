// WoofIcon — custom dog-head-with-sound-burst icon for the woof button (FR17).
// Source: brand/icons/woof/03-side-sound.svg (recommended in notes.md).
// fill="currentColor" — inherits button text color with no extra CSS.
import React from 'react'

export function WoofIcon({ size = 14, className }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      width={size}
      height={size}
      aria-hidden
      className={className}
    >
      {/* Side profile dog head with sound-dot cluster near mouth */}
      {/* Floppy ear */}
      <ellipse cx="3" cy="12" rx="2" ry="5" transform="rotate(-10 3 12)"/>
      {/* Skull */}
      <circle cx="8.5" cy="9" r="6.5"/>
      {/* Upper jaw */}
      <rect x="8" y="12" width="9.5" height="3" rx="1.5"/>
      {/* Lower jaw */}
      <rect x="9.5" y="18" width="8" height="3" rx="1.5"/>
      {/* Sound dots: diagonal scatter upper-right of snout tip, indicating bark */}
      <circle cx="19.5" cy="12.5" r="1.4"/>
      <circle cx="21.5" cy="10.8" r="1.1"/>
      <circle cx="23" cy="13" r="0.9"/>
    </svg>
  )
}
