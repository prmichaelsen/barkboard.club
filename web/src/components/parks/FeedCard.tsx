// FeedCard — single activity item in a park's recent-feed (check-in or post).

import { Link } from '@tanstack/react-router'
import { DogSilhouette } from '~/components/icons'
import { relativeTime } from '~/lib/utils/relativeTime'

const ETA_LABELS: Record<string, string> = {
  here_now:  'Here now',
  in_5min:   'In 5 min',
  in_15min:  'In 15 min',
  in_30min:  'In 30 min',
  in_1hour:  'In ~1 hour',
}

export interface FeedCheckin {
  type: 'checkin'
  id: string
  dog_id: string
  arrived_at: number
  eta_label: string
  vibe_note: string | null
  dog_name: string
  dog_photo_url: string | null
  _ts: number
}

export interface FeedPost {
  type: 'post'
  id: string
  dog_id: string
  text: string
  photo_url: string | null
  created_at: number
  dog_name: string
  dog_photo_url: string | null
  _ts: number
}

export type FeedItem = FeedCheckin | FeedPost

export function FeedCard({ item }: { item: FeedItem }) {
  return (
    <div className="flex gap-3 py-3 border-b border-[color:var(--color-bone)] last:border-0">
      <div className="shrink-0">
        {item.dog_photo_url ? (
          <img
            src={item.dog_photo_url}
            alt={item.dog_name}
            className="w-9 h-9 rounded-full object-cover border border-[color:var(--color-bone)]"
          />
        ) : (
          <span className="w-9 h-9 rounded-full bg-[color:var(--color-bone)] flex items-center justify-center">
            <DogSilhouette size={18} className="text-[color:var(--color-mud)]" />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          <Link
            to="/dogs/$dogId"
            params={{ dogId: item.dog_id }}
            className="text-sm font-semibold text-[color:var(--color-bark)] hover:text-[color:var(--color-paw)] transition-colors"
          >
            {item.dog_name}
          </Link>
          {item.type === 'checkin' && (
            <span className="text-xs text-[color:var(--color-mud)]">
              checked in · {ETA_LABELS[item.eta_label] ?? item.eta_label}
            </span>
          )}
          {item.type === 'post' && (
            <span className="text-xs text-[color:var(--color-mud)]">barked</span>
          )}
          <span className="text-xs text-[color:var(--color-mud)] ml-auto">{relativeTime(item._ts)}</span>
        </div>
        {item.type === 'checkin' && item.vibe_note && (
          <p className="text-sm text-[color:var(--color-bark)] mt-0.5 italic">"{item.vibe_note}"</p>
        )}
        {item.type === 'post' && (
          <>
            <p className="text-sm text-[color:var(--color-bark)] mt-0.5">{item.text}</p>
            {item.photo_url && (
              <img
                src={item.photo_url}
                alt="bark photo"
                className="mt-2 rounded-xl max-h-48 object-cover border border-[color:var(--color-bone)]"
              />
            )}
          </>
        )}
      </div>
    </div>
  )
}
