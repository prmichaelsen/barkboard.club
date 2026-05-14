/// <reference types="vite/client" />
import React, { useEffect, useRef, useState } from 'react'
import {
  HeadContent,
  isRedirect,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
  useRouterState,
} from '@tanstack/react-router'
import { Home, Trees, Dog, LogIn, HeartHandshake, UserCircle2, Bell } from 'lucide-react'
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

// ─── useUnreadCount ───────────────────────────────────────────────────────────

function useUnreadCount(authed: boolean) {
  const [count, setCount] = React.useState(0)
  React.useEffect(() => {
    if (!authed) return
    const refresh = () => {
      fetch('/api/notifications/unread-count')
        .then(r => r.ok ? r.json() as Promise<{ count: number }> : Promise.resolve({ count: 0 }))
        .then(({ count }) => setCount(count))
        .catch(() => {})
    }
    refresh()
    const id = setInterval(refresh, 5 * 60_000)
    return () => clearInterval(id)
  }, [authed])
  return count
}

// ─── BottomNav ────────────────────────────────────────────────────────────────

const TAB_BASE_CLS = 'flex flex-col items-center gap-0.5 text-[color:var(--color-mud)] hover:text-[color:var(--color-paw)] transition-colors px-2 py-1 min-w-0'
const TAB_ACTIVE_CLS = 'text-[color:var(--color-paw)]'

// ─── OverflowMenu ─────────────────────────────────────────────────────────────

function OverflowMenu() {
  const [open, setOpen] = useState(false)
  const [showAbout, setShowAbout] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  // Close on outside click
  useEffect(() => {
    if (!open && !showAbout) return
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false)
        setShowAbout(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open, showAbout])

  return (
    <div ref={menuRef} className="relative flex flex-col items-center">
      <button
        aria-label="Account menu"
        aria-expanded={open}
        onClick={() => setOpen(v => !v)}
        className={`${TAB_BASE_CLS} ${open ? TAB_ACTIVE_CLS : ''}`}
      >
        <UserCircle2 size={20} />
        <span className="text-[10px] font-medium">Account</span>
      </button>

      {open && (
        <div
          className="absolute bottom-full mb-2 right-0 min-w-[12rem] bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-xl shadow-lg py-1 z-50"
          role="menu"
        >
          {/* Primary destinations */}
          <Link
            to="/me/achievements"
            role="menuitem"
            className="block w-full text-left px-4 py-2.5 text-sm text-[color:var(--color-bark)] hover:bg-[color:var(--color-bone)]/40 transition-colors"
            onClick={() => setOpen(false)}
          >
            Achievements
          </Link>

          {/* Divider */}
          <div className="my-1 border-t border-[color:var(--color-bone)]" role="separator" />

          {/* Account actions */}
          <a
            href="/api/auth/sign-out"
            role="menuitem"
            className="block w-full text-left px-4 py-2.5 text-sm text-[color:var(--color-bark)] hover:bg-[color:var(--color-bone)]/40 transition-colors"
            onClick={() => setOpen(false)}
          >
            Sign out
          </a>

          {/* Divider */}
          <div className="my-1 border-t border-[color:var(--color-bone)]" role="separator" />

          {/* Settings */}
          <Link
            to="/me/settings"
            role="menuitem"
            className="block w-full text-left px-4 py-2.5 text-sm text-[color:var(--color-bark)] hover:bg-[color:var(--color-bone)]/40 transition-colors"
            onClick={() => setOpen(false)}
          >
            Settings
          </Link>

          {/* Support & info */}
          <a
            href="mailto:support@barkboard.club"
            role="menuitem"
            className="block w-full text-left px-4 py-2.5 text-sm text-[color:var(--color-bark)] hover:bg-[color:var(--color-bone)]/40 transition-colors"
            onClick={() => setOpen(false)}
          >
            Support
          </a>
          <button
            role="menuitem"
            onClick={() => { setOpen(false); setShowAbout(v => !v) }}
            className="block w-full text-left px-4 py-2.5 text-sm text-[color:var(--color-bark)] hover:bg-[color:var(--color-bone)]/40 transition-colors"
          >
            About
          </button>
        </div>
      )}

      {showAbout && !open && (
        <div className="absolute bottom-full mb-2 right-0 min-w-[12rem] bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-xl shadow-lg p-4 z-50 text-xs text-[color:var(--color-mud)] space-y-1">
          <p className="font-semibold text-[color:var(--color-bark)]">barkboard.club</p>
          <p>v0.1.0</p>
          <p>🐾 for dog park friends</p>
          <a
            href="mailto:support@barkboard.club"
            className="block underline hover:text-[color:var(--color-bark)] transition-colors"
          >
            support@barkboard.club
          </a>
          <p className="opacity-50 pt-1">Terms & Privacy coming soon</p>
          <button
            onClick={() => setShowAbout(false)}
            className="block text-[color:var(--color-mud)] underline hover:text-[color:var(--color-bark)] transition-colors mt-1"
          >
            Close
          </button>
        </div>
      )}
    </div>
  )
}

// ─── NotificationBell ─────────────────────────────────────────────────────────

function NotificationBell({ count, pathname }: { count: number; pathname: string }) {
  // Clear badge locally when on /notifications page
  const displayCount = pathname === '/notifications' ? 0 : count
  return (
    <Link
      to="/notifications"
      aria-label={displayCount > 0 ? `${displayCount} unread notifications` : 'Notifications'}
      className="fixed top-2 right-2 z-40 flex items-center justify-center w-9 h-9 rounded-full bg-[color:var(--color-cloud)]/90 backdrop-blur-sm border border-[color:var(--color-bone)] text-[color:var(--color-mud)] hover:text-[color:var(--color-paw)] transition-colors shadow-sm"
    >
      <Bell size={18} />
      {displayCount > 0 && (
        <span
          aria-hidden
          className="absolute -top-0.5 -right-0.5 min-w-[1.1rem] h-[1.1rem] flex items-center justify-center text-[9px] font-bold bg-amber-500 text-white rounded-full px-0.5"
        >
          {displayCount > 99 ? '99+' : displayCount}
        </span>
      )}
    </Link>
  )
}

function BottomNav({ user }: { user: unknown | null }) {
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 inset-x-0 z-50 border-t border-[color:var(--color-bone)] bg-[color:var(--color-cloud)]/95 backdrop-blur-sm"
      style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
    >
      <div className="max-w-2xl mx-auto flex items-center justify-around px-2 py-2">
        <Link
          to="/"
          activeOptions={{ exact: true }}
          className={TAB_BASE_CLS}
          activeProps={{ className: TAB_ACTIVE_CLS }}
        >
          <Home size={20} />
          <span className="text-[10px] font-medium">Barkboard</span>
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
            <OverflowMenu />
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
  )
}

// ─── RootLayout ───────────────────────────────────────────────────────────────

// Auth/pre-auth routes that need the barkboard wordmark header.
function isAuthRoute(pathname: string): boolean {
  return pathname.startsWith('/signin') || pathname.startsWith('/sniff/')
}

function RootLayout() {
  const { initialUser } = Route.useRouteContext()
  const { location } = useRouterState()
  const showHeader = isAuthRoute(location.pathname)
  const unreadCount = useUnreadCount(!!initialUser)

  // Stale-chunk recovery: after a new deploy, cached HTML references old chunk
  // hashes. When those 404, Vite fires 'vite:preloadError'. Auto-reload fetches
  // fresh HTML + new chunk URLs. One reload is enough; double-reload is safe
  // because the fresh build won't emit the error again.
  useEffect(() => {
    const handlePreloadError = () => window.location.reload()
    window.addEventListener('vite:preloadError', handlePreloadError)
    return () => window.removeEventListener('vite:preloadError', handlePreloadError)
  }, [])

  return (
    <div className="min-h-screen flex flex-col">
      {/* Skip nav */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[200] focus:px-4 focus:py-2 focus:rounded focus:bg-[color:var(--color-paw)] focus:text-white focus:text-sm focus:font-semibold"
      >
        Skip to main content
      </a>
      {!!initialUser && !showHeader && (
        <NotificationBell count={unreadCount} pathname={location.pathname} />
      )}
      {showHeader && (
        <header className="sticky top-0 z-50 border-b border-[color:var(--color-bone)] bg-[color:var(--color-cloud)]/95 backdrop-blur-sm">
          <div className="max-w-2xl mx-auto px-4 sm:px-6 py-4">
            <Link to="/" className="font-display text-lg font-extrabold tracking-tight flex items-center gap-2">
              <span className="text-2xl" aria-hidden>🐾</span>
              <span className="text-[color:var(--color-bark)]">barkboard</span>
            </Link>
          </div>
        </header>
      )}
      <main
        id="main-content"
        className="flex-1"
        style={{ paddingBottom: 'calc(4rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <Outlet />
      </main>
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
        {/* Stale-chunk recovery: inline script fires before React hydrates,
            catching errors that happen during initial module load. */}
        <script dangerouslySetInnerHTML={{
          __html: `window.addEventListener('vite:preloadError',function(){window.location.reload()});`
        }} />
        {children}
        <Scripts />
      </body>
    </html>
  )
}
