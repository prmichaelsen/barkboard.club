// /notifications — Notification inbox (auth-gated)

import React, { useState } from 'react'
import { createFileRoute, redirect, Link } from '@tanstack/react-router'
import { Bell } from 'lucide-react'
import { PrimaryRouteLayout } from '~/components/layout/PrimaryRouteLayout'
import { EmptyState, Spinner } from '~/components/ui'
import { NOTIFICATIONS_EMPTY_STATE, NOTIFICATIONS_MARK_ALL_READ } from '~/lib/notifications/copy'
import { getNotifications } from '~/lib/notifications/get-notifications.server-fn'
import type { NotificationData } from '~/lib/notifications/get-notifications.server-fn'
import { NotificationItem } from '~/components/bark'

export const Route = createFileRoute('/notifications')({
  head: () => ({ meta: [{ title: 'Notifications — barkboard.club' }] }),
  beforeLoad: ({ context, location }) => {
    if (!context.initialUser) {
      throw redirect({ to: '/signin', search: { redirect: location.href } })
    }
  },
  loader: async () => {
    const notifications = import.meta.env.SSR
      ? await (await import('~/lib/notifications/get-notifications.server-impl.server')).getNotificationsFn(50)
      : await getNotifications({ data: { limit: 50 } })
    return { notifications }
  },
  component: NotificationsPage,
})

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Renders a client-side Link wrapping NotificationItem, routed by kind. */
function NotificationLink({
  n,
  onClick,
}: {
  n: NotificationData
  onClick?: () => void
}) {
  const p = n.payload_json
  const unread = n.read_at === null
  const className = unread ? 'bg-[color:var(--color-paw)]/5 block' : 'block'
  const item = <NotificationItem notification={n} />

  switch (n.kind) {
    case 'bark-buddy-checkin':
    case 'park-condition-change':
      return (
        <Link to="/parks/$parkId" params={{ parkId: p.park_id ?? '' }} onClick={onClick} className={className}>
          {item}
        </Link>
      )
    case 'sniff-received':
      return (
        <Link to="/dogs/$dogId" params={{ dogId: p.dog_id ?? '' }} onClick={onClick} className={className}>
          {item}
        </Link>
      )
    case 'bark-post':
      return p.park_id
        ? <Link to="/parks/$parkId" params={{ parkId: p.park_id }} onClick={onClick} className={className}>{item}</Link>
        : <Link to="/dogs/$dogId" params={{ dogId: p.dog_id ?? '' }} onClick={onClick} className={className}>{item}</Link>
    default:
      return <Link to="/" onClick={onClick} className={className}>{item}</Link>
  }
}

// ─── Page ────────────────────────────────────────────────────────────────────

function NotificationsPage() {
  const loaderData = Route.useLoaderData()
  const [notifications, setNotifications] = useState<NotificationData[]>(loaderData.notifications)
  const [hasMore, setHasMore] = useState(loaderData.notifications.length === 50)
  const [loadingMore, setLoadingMore] = useState(false)

  async function fetchNotifications(before?: number) {
    const params = new URLSearchParams({ limit: '50' })
    if (before != null) params.set('before', String(before))
    const res = await fetch(`/api/notifications?${params.toString()}`)
    if (!res.ok) return []
    return res.json() as Promise<NotificationData[]>
  }

  async function handleLoadMore() {
    const last = notifications[notifications.length - 1]
    if (!last) return
    setLoadingMore(true)
    try {
      const more = await fetchNotifications(last.created_at)
      setNotifications(prev => [...prev, ...more])
      setHasMore(more.length === 50)
    } catch {
      // silent
    } finally {
      setLoadingMore(false)
    }
  }

  function markReadOptimistic(ids: string[]) {
    const now = Date.now()
    setNotifications(prev =>
      prev.map(n => ids.includes(n.id) ? { ...n, read_at: now } : n),
    )
    fetch('/api/notifications/read', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids }),
    }).catch(() => {})
  }

  async function handleMarkAllRead() {
    const now = Date.now()
    setNotifications(prev => prev.map(n => ({ ...n, read_at: n.read_at ?? now })))
    fetch('/api/notifications/read-all', { method: 'POST' }).catch(() => {})
  }

  const hasUnread = notifications.some(n => n.read_at === null)

  return (
    <PrimaryRouteLayout>
      {/* Header row */}
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-display font-extrabold text-[color:var(--color-bark)]">
          Notifications
        </h1>
        {hasUnread && (
          <button
            onClick={() => { void handleMarkAllRead() }}
            className="text-xs font-semibold text-[color:var(--color-paw)] hover:underline transition-colors"
          >
            {NOTIFICATIONS_MARK_ALL_READ}
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          icon={<Bell size={40} />}
          title="No notifications yet."
          body={NOTIFICATIONS_EMPTY_STATE}
        />
      ) : (
        <ul className="divide-y divide-[color:var(--color-bone)] border border-[color:var(--color-bone)] rounded-xl overflow-hidden">
          {notifications.map(n => (
            <li key={n.id}>
              <NotificationLink
                n={n}
                onClick={n.read_at === null ? () => markReadOptimistic([n.id]) : undefined}
              />
            </li>
          ))}
        </ul>
      )}

      {hasMore && (
        <div className="mt-6 text-center">
          <button
            onClick={() => { void handleLoadMore() }}
            disabled={loadingMore}
            className="text-xs font-semibold text-[color:var(--color-mud)] border border-[color:var(--color-bone)] rounded-full px-5 py-2 hover:bg-[color:var(--color-bone)]/40 transition-colors disabled:opacity-50"
          >
            {loadingMore ? 'Loading…' : 'Load more'}
          </button>
        </div>
      )}
    </PrimaryRouteLayout>
  )
}
