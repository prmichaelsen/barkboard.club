-- Migration 0011: prune deprecated condition kinds (treats, shady_spot_open)
-- Decision: conditions-pruned-2026-05-14 — low long-term signal value; orphaned tags dropped silently
--
-- The server-side zod schema already excludes these kinds (no new records can be created).
-- This migration soft-deletes any existing active reports with the deprecated kinds.
-- The CHECK constraint is intentionally left unchanged; the API-layer validation is the effective gate.

UPDATE reports
SET cleared_at = CAST((unixepoch('now') * 1000) AS INTEGER)
WHERE kind IN ('treats', 'shady_spot_open')
  AND cleared_at IS NULL;
