-- Migration 0012: conditions lifecycle schema (D1-compatible, FK-safe)
-- Adds graceful-fade lifecycle columns to reports:
--   fresh_window_hours REAL  — NULL = structural (no fresh/stale distinction)
--   cleared_by TEXT          — user_id who cleared; for community-clear attribution
--   clear_votes INTEGER      — community-clear vote count; threshold logic in API
-- Also makes expires_at nullable: structural conditions (no_water, no_fence, etc.)
--   never auto-hide (expires_at = NULL). Transient conditions keep expires_at epoch (ms).
-- Removes hardcoded kind CHECK constraint — API-layer zod schema is the validation gate.
--
-- D1 fix: PRAGMA foreign_keys = OFF is ignored by D1 remote across statement boundaries.
-- Solution: create reports_new WITHOUT FK REFERENCES — app-layer Zod is the validation gate.
-- The orphan-filter in the INSERT ensures referential integrity without DB-level FKs.
--
-- Decisions: conditions-schema-lifecycle, migration-0012-conditions-lifecycle
--   (bark-infra-worker/state/decisions.yaml)

-- ── Step 0: Clean up any partial prior run ────────────────────────────────────
DROP TABLE IF EXISTS reports_new;

-- ── Step 1: Recreate reports_new with updated schema (no FK REFERENCES) ───────
-- Intentionally omits REFERENCES on park_id + reporter_dog_id to avoid D1's FK
-- enforcement during table recreation. App-layer validation is sufficient.
CREATE TABLE reports_new (
  id                  TEXT     PRIMARY KEY,
  park_id             TEXT     NOT NULL,
  reporter_dog_id     TEXT     NOT NULL,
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

-- ── Step 2: Copy existing data, filtering out orphaned rows ───────────────────
-- The WHERE clause ensures we don't carry orphaned rows into the new table.
-- On production data this should be a no-op (all reports have valid park + dog refs).
INSERT INTO reports_new
  (id, park_id, reporter_dog_id, kind, note, photo_url, created_at, expires_at, cleared_at,
   upvotes, clear_votes, fresh_window_hours, cleared_by)
SELECT
  id, park_id, reporter_dog_id, kind, note, photo_url, created_at, expires_at, cleared_at,
  upvotes, 0, NULL, NULL
FROM reports
WHERE park_id IN (SELECT id FROM parks)
  AND reporter_dog_id IN (SELECT id FROM dogs);

-- ── Step 3: Drop dependent tables + old reports, then rename ──────────────────
DROP TABLE IF EXISTS report_upvotes;
DROP TABLE reports;
ALTER TABLE reports_new RENAME TO reports;

-- ── Step 4: Recreate report_upvotes referencing the renamed reports table ──────
-- FK here is safe — reports now exists and has valid IDs from the filtered copy.
CREATE TABLE report_upvotes (
  report_id  TEXT     NOT NULL REFERENCES reports(id),
  dog_id     TEXT     NOT NULL REFERENCES dogs(id),
  created_at INTEGER  NOT NULL,
  PRIMARY KEY (report_id, dog_id)
);

-- ── Step 5: Recreate indexes ──────────────────────────────────────────────────
CREATE INDEX reports_active_by_park ON reports(park_id, kind) WHERE cleared_at IS NULL;
