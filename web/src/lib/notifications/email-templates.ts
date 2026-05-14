// Email templates — subjects and bodies for bark notification emails
// Authored by bark-content-worker.
// Decisions recorded in bark-content-worker/state/decisions.yaml: notifications-email-templates
//
// Two event kinds trigger email: bark-buddy-checkin and park-condition-change.
// Both support a single-event form and a digest form (rate-limit collapsed).
// Template fields: plain-text functions; caller supplies a URL for the CTA link.

// ─── bark-buddy-checkin ───────────────────────────────────────────────────────

export const EMAIL_TEMPLATES = {
  'bark-buddy-checkin': {
    /** Single check-in email */
    single: {
      subject: (p: { dogName: string; parkName: string }) =>
        `${p.dogName} is at ${p.parkName} 🐾`,
      /**
       * Plain-text body. Caller renders HTML wrapper around this.
       * checkinUrl: deep link to the check-in or park view.
       */
      body: (p: { dogName: string; parkName: string; checkinUrl: string }) =>
        `${p.dogName} just checked in at ${p.parkName}.\n\nSee who's there: ${p.checkinUrl}`,
    },
    /** Digest email: rate-limit collapsed multiple check-ins into one */
    digest: {
      subject: (p: { count: number }) =>
        `${p.count} buddy check-ins in the last 30 min`,
      /**
       * body: caller passes pre-formatted bullet list as `itemList`.
       * Each item should be "• {dogName} → {parkName}".
       * appUrl: link to the app home/notifications.
       */
      body: (p: { itemList: string; appUrl: string }) =>
        `${p.itemList}\n\nOpen barkboard: ${p.appUrl}`,
    },
  },

  'park-condition-change': {
    /** Single condition-change email (action = 'added' | 'cleared') */
    single: {
      subject: (p: { parkName: string; action: 'added' | 'cleared' }) =>
        p.action === 'added'
          ? `Heads up: condition reported at ${p.parkName}`
          : `Update: condition cleared at ${p.parkName}`,
      body: (p: {
        parkName: string
        conditionLabel: string
        action: 'added' | 'cleared'
        parkUrl: string
      }) =>
        p.action === 'added'
          ? `${p.conditionLabel} was just reported at ${p.parkName}. Check the park before heading out:\n${p.parkUrl}`
          : `"${p.conditionLabel}" has been cleared at ${p.parkName}.\n${p.parkUrl}`,
    },
    /** Digest email: multiple condition changes collapsed */
    digest: {
      subject: (p: { count: number }) =>
        `${p.count} condition updates at your favorite parks`,
      body: (p: { itemList: string; appUrl: string }) =>
        `${p.itemList}\n\nOpen barkboard: ${p.appUrl}`,
    },
  },
} as const
