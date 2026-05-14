/// <reference types="vite/client" />
import React, { useState } from 'react'
import {
  HeadContent,
  isRedirect,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
} from '@tanstack/react-router'
import { Home, Trees, Dog, LogIn, Menu, X, HeartHandshake, Trophy, ChevronRight } from 'lucide-react'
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

// ─── BottomNav ────────────────────────────────────────────────────────────────

const TAB_BASE_CLS = 'flex flex-col items-center gap-0.5 text-[color:var(--color-mud)] hover:text-[color:var(--color-paw)] transition-colors px-4 py-1'
const TAB_ACTIVE_CLS = 'text-[color:var(--color-paw)]'

function BottomNav({ user }: { user: unknown | null }) {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <>
      {/* Hamburger popover — authenticated overflow: Achievements + Sign out */}
      {menuOpen && user && (
        <div className="fixed inset-0 z-[60]" onClick={() => setMenuOpen(false)}>
          <div
            className="absolute bottom-[4.5rem] right-4 bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-2xl shadow-lg py-2 min-w-[180px]"
            onClick={e => e.stopPropagation()}
          >
            <Link
              to="/me/achievements"
              onClick={() => setMenuOpen(false)}
              className="flex items-center justify-between px-4 py-2.5 text-sm text-[color:var(--color-bark)] hover:bg-[color:var(--color-bone)]/60 rounded-xl mx-1 gap-3"
            >
              <span className="flex items-center gap-2">
                <Trophy size={16} className="text-[color:var(--color-mud)]" />
                Achievements
              </span>
              <ChevronRight size={14} className="text-[color:var(--color-mud)]" />
            </Link>
            <div className="h-px bg-[color:var(--color-bone)] mx-4 my-1" />
            <a
              href="/api/auth/sign-out"
              className="block px-4 py-2.5 text-sm text-[color:var(--color-bark)] hover:bg-[color:var(--color-bone)]/60 rounded-xl mx-1"
            >
              Sign out
            </a>
          </div>
        </div>
      )}

      {/* Bottom tab bar */}
      <nav
        aria-label="Primary navigation"
        className="fixed bottom-0 inset-x-0 z-50 border-t border-[color:var(--color-bone)] bg-[color:var(--color-cloud)]/95 backdrop-blur-sm"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
      >
        <div className="max-w-2xl mx-auto flex items-center justify-around px-4 py-2">
          <Link
            to="/"
            activeOptions={{ exact: true }}
            className={TAB_BASE_CLS}
            activeProps={{ className: TAB_ACTIVE_CLS }}
          >
            <Home size={20} />
            <span className="text-[10px] font-medium">Feed</span>
          </Link>
          <Link
            to="/parks"
            activeOptions={{ exact: false }}
            className={TAB_BASE_CLS}
            activeProps={{ className: TAB_ACTIVE_CLS }}
          >
            <Trees size={20} />
            <span className="text-[10px] font-medium">Parks</span>
          </Link>
          {user ? (
            <>
              <Link
                to="/me/sniffs"
                activeOptions={{ exact: false }}
                className={TAB_BASE_CLS}
                activeProps={{ className: TAB_ACTIVE_CLS }}
              >
                <HeartHandshake size={20} />
                <span className="text-[10px] font-medium">Sniffs</span>
              </Link>
              <Link
                to="/me/dogs"
                activeOptions={{ exact: false }}
                className={TAB_BASE_CLS}
                activeProps={{ className: TAB_ACTIVE_CLS }}
              >
                <Dog size={20} />
                <span className="text-[10px] font-medium">My Dogs</span>
              </Link>
              <button
                aria-label="More options"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                onClick={() => setMenuOpen(v => !v)}
                className={`${TAB_BASE_CLS} ${menuOpen ? TAB_ACTIVE_CLS : ''}`}
              >
                {menuOpen ? <X size={20} /> : <Menu size={20} />}
                <span className="text-[10px] font-medium">More</span>
              </button>
            </>
          ) : (
            <Link
              to="/signin"
              search={{ redirect: undefined }}
              activeOptions={{ exact: true }}
              className={TAB_BASE_CLS}
              activeProps={{ className: TAB_ACTIVE_CLS }}
            >
              <LogIn size={20} />
              <span className="text-[10px] font-medium">Sign in</span>
            </Link>
          )}
        </div>
      </nav>
    </>
  )
}

// ─── RootLayout ───────────────────────────────────────────────────────────────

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
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-4">
          <Link to="/" className="font-display text-lg font-extrabold tracking-tight flex items-center gap-2">
            <span className="text-2xl" aria-hidden>🐾</span>
            <span className="text-[color:var(--color-bark)]">barkboard</span>
          </Link>
        </div>
      </header>
      <main
        id="main-content"
        className="flex-1"
        style={{ paddingBottom: 'calc(4rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <Outlet />
      </main>
      <footer className="border-t border-[color:var(--color-bone)]">
        <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 text-sm text-[color:var(--color-mud)] text-center">
          <p>barkboard.club — a dog park for your dog&rsquo;s social life.</p>
        </div>
      </footer>
      <BottomNav user={initialUser} />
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
