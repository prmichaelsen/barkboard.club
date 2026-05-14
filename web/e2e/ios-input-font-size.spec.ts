/**
 * Regression: iOS Safari auto-zoom prevention.
 *
 * iOS Safari zooms the viewport when a focused input has computed font-size < 16px.
 * The global CSS rule `input, select, textarea { font-size: max(16px, 1rem) }` sets
 * a floor, but Tailwind utility classes (text-xs, text-sm) in `@layer utilities`
 * take precedence over `@layer base` rules and can override it.
 *
 * This test asserts that every focusable text input and textarea on the signin
 * page (the only public route) has computed font-size >= 16px on a 375px-wide
 * (iPhone SE) viewport.
 *
 * Auth-gated pages (check-in, dog profile, parks, social controls) require a
 * logged-in session — add those here once auth helpers exist in the e2e harness.
 */

import { test, expect } from '@playwright/test'

const MOBILE_VIEWPORT = { width: 375, height: 667 }

test.describe('iOS auto-zoom — input font-size ≥ 16px', () => {
  test('signin page: all text inputs and textareas ≥ 16px', async ({ page }) => {
    await page.setViewportSize(MOBILE_VIEWPORT)
    await page.goto('/signin')

    const violations = await page.$$eval(
      'input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=submit]):not([type=button]):not([type=reset]), textarea',
      (elements) =>
        elements
          .map((el) => {
            const fs = parseFloat(window.getComputedStyle(el).fontSize)
            return { tag: el.tagName, type: (el as HTMLInputElement).type ?? '', selector: el.getAttribute('aria-label') ?? el.id ?? '', fontSize: fs }
          })
          .filter((e) => e.fontSize < 16),
    )

    expect(
      violations,
      `Found inputs with font-size < 16px (iOS auto-zoom risk): ${JSON.stringify(violations, null, 2)}`,
    ).toHaveLength(0)
  })
})
