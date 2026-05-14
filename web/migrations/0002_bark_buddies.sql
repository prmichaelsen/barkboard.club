-- Migration 0002: bark_buddies table (FR16)
-- Broadcaster-granted visibility model (DR16):
--   When broadcaster_dog_id adds audience_dog_id, the audience dog sees the
--   broadcaster's check-ins distinctly in their bark buddy feed.
--   Requires a mutual sniff edge between the two dogs (enforced in app layer).
--   Mute is the audience's lever; deletion is broadcaster-only.

CREATE TABLE IF NOT EXISTS bark_buddies (
  broadcaster_dog_id TEXT NOT NULL REFERENCES dogs(id),
  audience_dog_id    TEXT NOT NULL REFERENCES dogs(id),
  created_at         INTEGER NOT NULL,
  audience_muted     INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (broadcaster_dog_id, audience_dog_id),
  CHECK (broadcaster_dog_id != audience_dog_id)
);
CREATE INDEX IF NOT EXISTS bark_buddies_by_broadcaster ON bark_buddies(broadcaster_dog_id);
CREATE INDEX IF NOT EXISTS bark_buddies_by_audience    ON bark_buddies(audience_dog_id);
