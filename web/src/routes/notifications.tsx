// /notifications — Notification inbox (auth-gated)
// SSR: loader calls getNotificationsFn directly on server, getNotifications wrapper on CSR.

import React, { useState } from 'react'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { Bell } from 'lucide-react'
import { relativeTime } from '~/lib/utils/relativeTime'
import { PrimaryRouteLayout } from '~/components/layout/PrimaryRouteLayout'
import { EmptyState } from '~/components/ui'
import { NOTIFICATIONS_EMPTY_STATE, NOTIFICATIONS_MARK_ALL_READ } from '~/lib/notifications/copy'
import { getNotifications, getNotificationsFn } from '~/lib/notifications/get-notifications.server-fn'
import type { NotificationData } from '~/lib/notifications/get-notifications.server-fn'

export const Route = createFileRoute('/notifications')({
  head: () => ({ meta: [{ title: 'Notifications — barkboard.club' }] }),
  beforeLoad: ({ context, location }) => {
    if (!context.initialUser) {
      throw redirect({ to: '/signin', search: { redirect: location.href } })
    }
  },
  loader: async () => {
    const notifications = import.meta.env.SSR
      ? await getNotificationsFn(50)
      : await getNotifications({ data: { limit: 50 } })
    return { notifications }
  },
  component: NotificationsPage,
})

// ─── Types ───────────────────────────────────────────────────────────────────

type NotificationKind = 'bark-buddy-checkin' | 'park-condition-change' | 'sniff-received' | 'bark-post'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function notificationHref(n: NotificationData): string {
  const p = n.payload_json
  switch (n.kind as NotificationKind) {
    case 'bark-buddy-checkin':    return `/parks/${p.park_id ?? ''}`
    case 'park-condition-change': return `/parks/${p.park_id ?? ''}`
    case 'sniff-received':        return `/dogs/${p.dog_id ?? ''}`
    case 'bark-post':             return p.park_id ? `/parks/${p.park_id}` : `/dogs/${p.dog_id ?? ''}`
    default:                      return '/'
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
        <ul className="space-y-2">
          {notifications.map(n => {
            const unread = n.read_at === null
            const href = notificationHref(n)
            return (
              <li key={n.id}>
                <a
                  href={href}
                  onClick={() => { if (unread) markReadOptimistic([n.id]) }}
                  className={`flex items-start gap-3 px-4 py-3 rounded-xl border border-[color:var(--color-bone)] transition-colors hover:border-[color:var(--color-paw)]/40 ${unread ? 'bg-[color:var(--color-paw)]/5' : 'bg-[color:var(--color-cloud)]'}`}
                >
                  {/* Unread dot */}
                  <span className="shrink-0 mt-1.5">
                    {unread ? (
                      <span className="w-2 h-2 rounded-full bg-amber-500 block" aria-label="Unread" />
                    ) : (
                      <span className="w-2 h-2 block" aria-hidden />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-[color:var(--color-bark)]">{n.text}</p>
                    <p className="text-xs text-[color:var(--color-mud)] mt-0.5">
                      {relativeTime(n.created_at)}
                    </p>
                  </div>
                </a>
              </li>
            )
          })}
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
