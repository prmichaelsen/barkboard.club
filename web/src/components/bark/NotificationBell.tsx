// NotificationBell — Bell icon with optional unread count badge.
// Used in nav to signal pending notifications.

import { Bell } from 'lucide-react'
import { clsx } from 'clsx'

export interface NotificationBellProps {
  unreadCount: number
  className?: string
}

export function NotificationBell({ unreadCount, className }: NotificationBellProps) {
  const hasBadge = unreadCount > 0
  const badgeLabel = unreadCount > 9 ? '9+' : String(unreadCount)

  return (
    <span className={clsx('relative inline-flex items-center justify-center', className)}>
      <Bell size={20} aria-hidden />
      {hasBadge && (
        <span
          aria-label={`${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`}
          className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold leading-4 text-center"
        >
          {badgeLabel}
        </span>
      )}
      {!hasBadge && <span className="sr-only">No unread notifications</span>}
    </span>
  )
}
