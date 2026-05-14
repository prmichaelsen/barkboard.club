-- Migration 0006_source_agnostic_parks: superseded by 0006_drop_google_cols.sql
-- Both files share the 0006 prefix; 0006_drop_google_cols runs first alphabetically
-- and does the full schema change. This file is a no-op for idempotency.
SELECT 1;
