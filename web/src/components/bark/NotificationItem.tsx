// NotificationItem — single row in the notifications list.
// Presentational only — caller wraps in a Link or handles onClick.

import { MapPin, Handshake, ChevronRight } from 'lucide-react'
import { clsx } from 'clsx'
import { relativeTime } from '~/lib/utils/relativeTime'

export type NotificationKind = 'bark-buddy-checkin' | 'park-condition-change' | 'sniff-received' | 'bark-post'

export interface NotificationItemProps {
  notification: {
    id: string
    kind: NotificationKind
    text: string
    created_at: number
    read_at: number | null
  }
  className?: string
}

function KindIcon({ kind }: { kind: NotificationKind }) {
  const Icon = kind === 'sniff-received' ? Handshake : MapPin
  return <Icon size={18} aria-hidden className="shrink-0 text-[color:var(--color-mud)]" />
}

export function NotificationItem({ notification: n, className }: NotificationItemProps) {
  const unread = n.read_at === null

  return (
    <div
      className={clsx(
        'py-3 px-4 flex items-center gap-3 hover:bg-[color:var(--color-bone)]/30 cursor-pointer transition-colors',
        className,
      )}
    >
      {/* Unread dot */}
      <span className="shrink-0 flex items-center justify-center w-2">
        {unread
          ? <span className="w-1.5 h-1.5 rounded-full bg-amber-500 block" aria-label="Unread" />
          : <span className="w-1.5 h-1.5 block" aria-hidden />
        }
      </span>

      {/* Kind icon */}
      <KindIcon kind={n.kind} />

      {/* Text + timestamp */}
      <div className="min-w-0 flex-1">
        <p className={clsx(
          'text-sm text-[color:var(--color-bark)] truncate',
          unread ? 'font-medium' : 'font-normal text-[color:var(--color-mud)]',
        )}>
          {n.text}
        </p>
        <p className="text-xs text-[color:var(--color-mud)] mt-0.5">
          {relativeTime(n.created_at)}
        </p>
      </div>

      {/* Chevron */}
      <ChevronRight size={16} aria-hidden className="shrink-0 text-[color:var(--color-mud)]" />
    </div>
  )
}
