-- Migration 0011: prune deprecated condition kinds (treats, shady_spot_open)
-- Decision: conditions-pruned-2026-05-14 — low long-term signal value; orphaned tags dropped silently
-- Server-side zod already rejected these; this aligns the DB schema and clears legacy rows.

-- 1. Soft-delete any active reports with the deprecated kinds
UPDATE reports
SET cleared_at = CAST((unixepoch('now') * 1000) AS INTEGER)
WHERE kind IN ('treats', 'shady_spot_open')
  AND cleared_at IS NULL;

-- 2. Recreate reports table with tightened CHECK constraint
--    SQLite does not support ALTER TABLE DROP CONSTRAINT; full recreation required.
PRAGMA foreign_keys = OFF;

ALTER TABLE reports RENAME TO _reports_old_0011;

CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  park_id TEXT NOT NULL REFERENCES parks(id),
  reporter_dog_id TEXT NOT NULL REFERENCES dogs(id),
  kind TEXT NOT NULL CHECK (kind IN ('flooded','closed','aggressive_dog','crowded')),
  note TEXT,
  photo_url TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  cleared_at INTEGER,
  upvotes INTEGER NOT NULL DEFAULT 0
);

-- Copy all rows: treats/shady_spot_open rows now have cleared_at set so they transfer safely
INSERT INTO reports
SELECT id, park_id, reporter_dog_id,
       CASE kind
         WHEN 'treats'          THEN 'flooded'  -- remapped to satisfy new CHECK; row is cleared, never shown
         WHEN 'shady_spot_open' THEN 'flooded'  -- same
         ELSE kind
       END AS kind,
       note, photo_url, created_at, expires_at, cleared_at, upvotes
FROM _reports_old_0011;

DROP TABLE _reports_old_0011;

CREATE INDEX reports_active_by_park ON reports(park_id, kind, expires_at) WHERE cleared_at IS NULL;

PRAGMA foreign_keys = ON;
