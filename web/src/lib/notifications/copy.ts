// Notification copy — in-app notification cards, empty states, settings screen, park favorites
// Authored by bark-content-worker.
// Decisions recorded in bark-content-worker/state/decisions.yaml: notifications-copy
//
// Template tokens: {camelCase} — brace-substitution, consistent with achievements/copy.ts.
// Icon field: lucide-react component name (string) or emoji (🐾 brand mark only).
// sniff-received always uses 🐾; other kinds use lucide.

// ─── Per-kind notification copy ───────────────────────────────────────────────

export type NotificationKind =
  | 'bark-buddy-checkin'
  | 'park-condition-change'
  | 'sniff-received'
  | 'bark-post'

export type NotificationCopy = {
  /** Short human-readable kind label */
  label: string
  /**
   * Display string template for the notification card.
   * Tokens: {dogName}, {parkName}, {conditionLabel}, {fromDogName}, {yourDogName}
   */
  template: string
  /**
   * Icon to show on the notification card.
   * Lucide component name or '🐾' for sniff-received.
   */
  icon: string
}

export const NOTIFICATION_COPY: Record<NotificationKind, NotificationCopy> = {
  'bark-buddy-checkin': {
    label: 'Buddy check-in',
    template: '{dogName} checked in at {parkName}',
    icon: 'MapPin',
  },
  'park-condition-change': {
    label: 'Park update',
    // action = 'added' | 'cleared' — caller substitutes the right template
    template: '{conditionLabel} reported at {parkName}',
    icon: 'AlertTriangle',
  },
  'sniff-received': {
    label: 'New sniff',
    template: '{fromDogName} sniffed {yourDogName}',
    icon: '🐾',
  },
  'bark-post': {
    label: 'New bark',
    template: '{dogName} barked at {parkName}',
    icon: 'MessageCircle',
  },
}

/**
 * Condition-change template variant for when a condition is cleared.
 * Caller selects between template (added) and this (cleared) based on action field.
 */
export const CONDITION_CLEARED_NOTIFICATION_TEMPLATE =
  '{conditionLabel} cleared at {parkName}'

// ─── Empty states ─────────────────────────────────────────────────────────────

/** /notifications route — user has zero notifications */
export const NOTIFICATIONS_EMPTY_STATE =
  'No notifications yet. Listen to a buddy or favorite a park to start getting updates.'

/** Mark-all-read affordance label */
export const NOTIFICATIONS_MARK_ALL_READ = 'Mark all read'

// ─── Settings screen — email opt-out section ──────────────────────────────────

export const NOTIFICATION_SETTINGS_COPY = {
  section_heading: 'Email notifications',

  buddy_checkins_label: 'Buddy check-ins',
  buddy_checkins_description: 'Email me when dogs you follow check in',

  park_conditions_label: 'Park conditions',
  park_conditions_description: 'Email me about conditions at your favorite parks',

  /** Rate-limit disclosure beneath the toggles */
  rate_limit_footer: 'Emails are sent at most once every 30 minutes per event type.',
}

// ─── Park favorites copy ──────────────────────────────────────────────────────

export const PARK_FAVORITES_COPY = {
  favorite_action: 'Favorite',
  unfavorite_action: 'Favorited',
  favorites_tab: 'Favorites',
  all_parks_tab: 'All parks',
  /** Shown in the Favorites tab when the user has no favorite parks */
  empty_favorites: 'Star a park to save it here and get notified about conditions.',
}
