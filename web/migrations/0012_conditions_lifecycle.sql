-- Migration 0012: conditions lifecycle schema
-- Adds graceful-fade lifecycle columns to reports:
--   fresh_window_hours REAL  — NULL = structural (no fresh/stale distinction)
--   cleared_by TEXT          — user_id who cleared; for community-clear attribution
--   clear_votes INTEGER      — community-clear vote count; threshold logic in API
-- Also makes expires_at nullable: structural conditions (no_water, no_fence, etc.)
--   never auto-hide (expires_at = NULL). Transient conditions keep expires_at epoch (ms).
-- Removes hardcoded kind CHECK constraint — API-layer zod schema is the validation gate.
--
-- NOTE: report_upvotes references reports(id) via FK, so we must recreate both tables.
-- Decisions: conditions-schema-lifecycle (bark-infra-worker/state/decisions.yaml)

PRAGMA foreign_keys = OFF;

-- ── Step 1: Recreate reports_new with updated schema ─────────────────────────
CREATE TABLE reports_new (
  id                  TEXT     PRIMARY KEY,
  park_id             TEXT     NOT NULL REFERENCES parks(id),
  reporter_dog_id     TEXT     NOT NULL REFERENCES dogs(id),
  kind                TEXT     NOT NULL,
  note                TEXT,
  photo_url           TEXT,
  created_at          INTEGER  NOT NULL,
  expires_at          INTEGER,              -- NULL = no auto-hide (structural condition)
  cleared_at          INTEGER,              -- ms epoch; NULL = still active
  cleared_by          TEXT,                 -- user_id of who set cleared_at
  upvotes             INTEGER  NOT NULL DEFAULT 0,
  clear_votes         INTEGER  NOT NULL DEFAULT 0,
  fresh_window_hours  REAL                  -- NULL = structural; per-row from registry at insert
);

-- ── Step 2: Copy all existing data ───────────────────────────────────────────
INSERT INTO reports_new
  (id, park_id, reporter_dog_id, kind, note, photo_url, created_at, expires_at, cleared_at,
   upvotes, clear_votes, fresh_window_hours, cleared_by)
SELECT
  id, park_id, reporter_dog_id, kind, note, photo_url, created_at, expires_at, cleared_at,
  upvotes, 0, NULL, NULL
FROM reports;

-- ── Step 3: Drop dependent tables + old reports, then rename ─────────────────
DROP TABLE report_upvotes;
DROP TABLE reports;
ALTER TABLE reports_new RENAME TO reports;

-- ── Step 4: Recreate report_upvotes referencing new reports table ─────────────
CREATE TABLE report_upvotes (
  report_id  TEXT     NOT NULL REFERENCES reports(id),
  dog_id     TEXT     NOT NULL REFERENCES dogs(id),
  created_at INTEGER  NOT NULL,
  PRIMARY KEY (report_id, dog_id)
);

-- ── Step 5: Recreate indexes ─────────────────────────────────────────────────
CREATE INDEX reports_active_by_park ON reports(park_id, kind) WHERE cleared_at IS NULL;

PRAGMA foreign_keys = ON;
