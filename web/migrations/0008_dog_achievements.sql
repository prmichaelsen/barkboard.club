-- Migration 0008: FR19 dog achievements
-- dog_achievements stores awarded achievement badges per dog.
-- kind identifies the achievement type (barkstreak_3, pawplorer_5, etc.)
-- metadata is JSON for extra context (e.g. participating dog IDs for dog_pack_3)

CREATE TABLE dog_achievements (
  id TEXT PRIMARY KEY,
  dog_id TEXT NOT NULL REFERENCES dogs(id),
  kind TEXT NOT NULL,
  awarded_at INTEGER NOT NULL,
  metadata TEXT,   -- JSON
  UNIQUE (dog_id, kind, awarded_at)
);
CREATE INDEX achievements_by_dog ON dog_achievements(dog_id, awarded_at DESC);
