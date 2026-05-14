// PrimaryRouteLayout — canonical shell for all top-level nav routes.
// Owns horizontal padding, max-width, and vertical rhythm.
// Every top-level route (Barkboard, Parks, My Dogs, Sniffs, Achievements, Check-in)
// renders its content inside this component.
//
// Values chosen at 2026-05-14 (decisions.yaml: top-level-layout-shell):
//   max-width : max-w-2xl (42rem / 672px) — readable on tablet/desktop; unconstrained on mobile
//   h-padding : px-4 sm:px-6             — 16px mobile, 24px tablet
//   v-padding : pt-6 pb-8               — 24px top, 32px bottom (balanced below floating account chip)
//   section-gap: gap-6 rhythm via space-y-6 in children (not enforced here)

import React from 'react'

interface PrimaryRouteLayoutProps {
  children: React.ReactNode
  /** Override top padding when the page has its own hero/header treatment */
  noPaddingTop?: boolean
}

export function PrimaryRouteLayout({ children, noPaddingTop = false }: PrimaryRouteLayoutProps) {
  return (
    <div className={`max-w-2xl mx-auto px-4 sm:px-6 ${noPaddingTop ? 'pb-8' : 'pt-6 pb-8'}`}>
      {children}
    </div>
  )
}
