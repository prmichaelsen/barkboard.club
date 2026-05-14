-- Migration 0003: Replace bark_buddies with correct broadcaster/audience schema (DR16)
-- The table was created in a previous session with the spec schema (dog_id, buddy_dog_id,
-- push_enabled) but the authoritative design uses broadcaster/audience column names and
-- audience_muted semantics. The table is empty (FR16 was never exposed in the UI), so
-- drop + recreate is safe.

DROP TABLE IF EXISTS bark_buddies;

CREATE TABLE bark_buddies (
  broadcaster_dog_id TEXT NOT NULL REFERENCES dogs(id),
  audience_dog_id    TEXT NOT NULL REFERENCES dogs(id),
  created_at         INTEGER NOT NULL,
  audience_muted     INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (broadcaster_dog_id, audience_dog_id),
  CHECK (broadcaster_dog_id != audience_dog_id)
);
CREATE INDEX bark_buddies_by_broadcaster ON bark_buddies(broadcaster_dog_id);
CREATE INDEX bark_buddies_by_audience    ON bark_buddies(audience_dog_id);
