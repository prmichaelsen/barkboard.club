/// <reference types="vite/client" />
import React from 'react'
import {
  HeadContent,
  isRedirect,
  Link,
  Outlet,
  redirect,
  Scripts,
  createRootRoute,
} from '@tanstack/react-router'
import { getAuthSession } from '~/lib/auth/server-fn'
import appCss from '~/index.css?url'

function NotFound() {
  return (
    <div className="max-w-lg mx-auto px-4 py-24 text-center">
      <p className="font-mono text-xs uppercase tracking-widest text-[color:var(--color-paw)] mb-4">404</p>
      <h1 className="text-4xl mb-4">Page not found</h1>
      <Link to="/" className="text-[color:var(--color-paw)] underline">Back home</Link>
    </div>
  )
}

function RootLayout() {
  const { initialUser } = Route.useRouteContext()

  return (
    <div className="min-h-screen flex flex-col">
      {/* Skip nav */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[200] focus:px-4 focus:py-2 focus:rounded focus:bg-[color:var(--color-paw)] focus:text-white focus:text-sm focus:font-semibold"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-50 border-b border-[color:var(--color-bone)] bg-[color:var(--color-cloud)]/95 backdrop-blur-sm">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
          <Link to="/" className="font-display text-lg font-extrabold tracking-tight flex items-center gap-2">
            <span className="text-2xl" aria-hidden>🐾</span>
            <span className="text-[color:var(--color-bark)]">barkboard</span>
          </Link>
          <nav aria-label="Primary navigation" className="flex gap-4 text-sm font-medium">
            <Link to="/parks" className="text-[color:var(--color-mud)] hover:text-[color:var(--color-paw)]">
              Parks
            </Link>
            {initialUser ? (
              <>
                <Link to="/check-in" className="text-[color:var(--color-mud)] hover:text-[color:var(--color-paw)]">
                  Check in
                </Link>
                <Link to="/me/dogs" className="text-[color:var(--color-mud)] hover:text-[color:var(--color-paw)]">
                  My dogs
                </Link>
              </>
            ) : (
              <Link to="/signin" search={{ redirect: undefined }} className="text-[color:var(--color-mud)] hover:text-[color:var(--color-paw)]">
                Sign in
              </Link>
            )}
          </nav>
        </div>
      </header>
      <main id="main-content" className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-[color:var(--color-bone)] mt-12">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 text-sm text-[color:var(--color-mud)] text-center">
          <p>barkboard.club — a dog park for your dog&rsquo;s social life.</p>
        </div>
      </footer>
    </div>
  )
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'barkboard.club' },
      { name: 'description', content: 'The dog-park social app. Check in, bark board, sniff friends.' },
      { name: 'theme-color', content: '#2D6A4F' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', href: 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🐾</text></svg>' },
    ],
  }),
  beforeLoad: async () => {
    try {
      const user = await getAuthSession()
      return { initialUser: user }
    } catch (err) {
      if (isRedirect(err)) throw err
      return { initialUser: null }
    }
  },
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
  component: RootLayout,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
