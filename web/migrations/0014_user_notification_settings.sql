-- Migration 0014: user notification email preferences + email rate-limit table
-- Adds opt-in columns to the better-auth "user" table (default: opted in, val=1).
-- Adds notification_rate_limit for 30-min send-once window per (user_id, kind).

ALTER TABLE "user" ADD COLUMN email_buddy_checkins INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "user" ADD COLUMN email_park_conditions INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS notification_rate_limit (
  user_id      TEXT    NOT NULL,
  kind         TEXT    NOT NULL,
  window_start INTEGER NOT NULL,
  event_count  INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (user_id, kind)
);
