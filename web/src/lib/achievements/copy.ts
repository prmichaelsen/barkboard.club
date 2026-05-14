// Achievement display copy — FR19 (dog achievements)
// Covers all v0.1.0 kinds from DR20.
//
// captionTemplate uses {n} for numeric placeholders, {park} for park name,
// {time} for time-of-day, {month} for month label.
//
// Voice rules (DR18):
//   - Dog is the actor; human is invisible.
//   - posts=barks, likes=woofs, replies=yips, reshares=rebarks, friends=sniffs
//   - Fun and specific; avoid generic filler ("Loyal Regular" ❌, "Park Regular" ✅)

export const ACHIEVEMENT_COPY: Record<
  string,
  { name: string; subtitle: string; captionTemplate: string }
> = {
  barkstreak_3: {
    name: 'Streak Starter',
    subtitle: 'showed up 3 days running',
    captionTemplate: '{n}-day streak at {park}',
  },

  barkstreak_7: {
    name: 'Park Regular',
    subtitle: 'kept showing up for a whole week',
    captionTemplate: '{n}-day streak at {park}',
  },

  barkstreak_30: {
    name: 'Devoted Hound',
    subtitle: "didn't miss a day for an entire month",
    captionTemplate: '{n}-day streak at {park}',
  },

  double_trouble: {
    name: 'Double Trouble',
    subtitle: 'hit the park twice in one day',
    captionTemplate: '{n} visits in a single day at {park}',
  },

  pawplorer_3: {
    name: 'Pawplorer',
    subtitle: 'sniffed out 3 different parks',
    captionTemplate: 'verified {n} parks and counting',
  },

  pawplorer_5: {
    name: 'Trail Hound',
    subtitle: 'explored 5 parks across the map',
    captionTemplate: 'verified {n} parks and counting',
  },

  pawplorer_10: {
    name: 'Map Sniffer',
    subtitle: 'left a paw print at 10 different parks',
    captionTemplate: 'verified {n} parks across the city',
  },

  pack_leader: {
    name: 'Pack Leader',
    subtitle: 'most visits at the park this month',
    captionTemplate: 'top dog at {park} in {month}',
  },

  early_bird: {
    name: 'Early Paws',
    subtitle: 'first to arrive at the park today',
    captionTemplate: 'first check-in of the day at {park}',
  },

  night_howl: {
    name: 'Night Howl',
    subtitle: 'checked in after dark',
    captionTemplate: 'after-dark check-in at {park} at {time}',
  },

  dog_pack_3: {
    name: 'Pack Party',
    subtitle: '3 sniff-friends all showed up at once',
    captionTemplate: '{n} sniff-friends at {park} in the same hour',
  },
}
