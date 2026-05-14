// Achievement display copy — FR19 (dog achievements)
// Covers all v0.1.0 kinds from DR20.
//
// captionTemplate uses {n} for numeric placeholders, {park} for park name,
// {time} for time-of-day, {month} for month label.
//
// Voice rules (DR20):
//   - Dog is the actor; human is invisible.
//   - posts=barks, likes=woofs, replies=yips, reshares=rebarks, friends=sniffs
//   - "verified visit" — never "check-in" in achievement copy
//   - Fun and specific; no corporate gamification language

export type AchievementCopy = {
  /** Short title shown on badge — title-case, dog-voice */
  displayName: string
  /** Fill-in-the-blank caption shown under the badge; use {n}/{park}/{month}/{time} */
  captionTemplate: string
  /** 1-sentence tooltip / card body — dog-voice, fun, not corporate */
  flavorText: string
  /** Icon vibe for bark-worker to resolve to a lucide icon */
  iconHint: string
}

export const ACHIEVEMENT_COPY: Record<string, AchievementCopy> = {
  barkstreak_3: {
    displayName: 'Streak Starter',
    captionTemplate: '{n}-day streak at {park}',
    flavorText: 'Three days in a row — this dog\'s nose knows the way.',
    iconHint: 'flame, warm and energetic, small but building',
  },

  barkstreak_7: {
    displayName: 'Park Regular',
    captionTemplate: '{n}-day streak at {park}',
    flavorText: 'A whole week of sniffing the same good smells. No regrets.',
    iconHint: 'calendar with a paw mark, steady and committed',
  },

  barkstreak_30: {
    displayName: 'Devoted Hound',
    captionTemplate: '{n}-day streak at {park}',
    flavorText: 'Thirty days of showing up. Rain, shine, or squirrel distraction.',
    iconHint: 'trophy or ribbon wrapped in a flame streak',
  },

  double_trouble: {
    displayName: 'Double Trouble',
    captionTemplate: '{n} verified visits in one day at {park}',
    flavorText: 'Once is good. Twice is a lifestyle.',
    iconHint: 'two overlapping paw prints, bold and bouncy',
  },

  pawplorer_3: {
    displayName: 'Pawplorer',
    captionTemplate: '{n} parks sniffed out',
    flavorText: 'Three parks explored. The world is full of good smells.',
    iconHint: 'compass with a paw at center, sense of adventure',
  },

  pawplorer_5: {
    displayName: 'Trail Hound',
    captionTemplate: '{n} parks sniffed out',
    flavorText: 'Five parks and counting. Every hydrant tells a different story.',
    iconHint: 'map with dotted trail and paw prints as waypoints',
  },

  pawplorer_10: {
    displayName: 'Map Sniffer',
    captionTemplate: '{n} parks across the city',
    flavorText: 'Ten parks verified. This dog is a local legend.',
    iconHint: 'city map with many pins, explorer energy',
  },

  pack_leader: {
    displayName: 'Pack Leader',
    captionTemplate: 'top dog at {park} in {month}',
    flavorText: 'Most verified visits this month. The regulars know this dog by smell.',
    iconHint: 'crown with a small paw on it, regal but goofy',
  },

  early_bird: {
    displayName: 'Early Paws',
    captionTemplate: 'first verified visit of the day at {park}',
    flavorText: 'First nose through the gate. The park was still dewy and perfect.',
    iconHint: 'sun just cresting a horizon or fence, soft morning light',
  },

  night_howl: {
    displayName: 'Night Howl',
    captionTemplate: 'after-dark verified visit at {park} at {time}',
    flavorText: 'The park at night smells completely different. This dog knows.',
    iconHint: 'crescent moon with a small howling silhouette below',
  },

  dog_pack_3: {
    displayName: 'Pack Party',
    captionTemplate: '{n} sniff-friends at {park} in the same hour',
    flavorText: 'Three mutual sniffs, one park, one magical hour. That\'s a pack.',
    iconHint: 'three overlapping paw prints, group energy, slight chaos',
  },
}

// ─── Section UI strings ───────────────────────────────────────────────────────

/** Section heading for achievements on the dog profile */
export const ACHIEVEMENTS_SECTION_HEADER = 'Bark Badges'

/** "View all" link text */
export const ACHIEVEMENTS_VIEW_ALL = 'sniff all badges'

/** Shown when a dog has no achievements yet */
export const ACHIEVEMENTS_EMPTY_STATE =
  "No badges yet. The parks aren't going to sniff themselves."

/** Prefix for the award date shown under each badge */
export const ACHIEVEMENTS_AWARDED_LABEL = 'First sniffed on'
