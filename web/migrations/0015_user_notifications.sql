-- Migration 0015: user_notifications — in-app notification inbox per user
-- kind enum: bark-buddy-checkin | park-condition-change | sniff-received | bark-post
-- payload_json carries event-specific fields (park_id, dog_id, etc.)
-- read_at NULL = unread; set to epoch-ms on read.
-- history window: last 30 days enforced at query time, not by TTL column.
-- No FK constraint on user_id — avoids D1 FK cross-table issues (see migration 0012).

CREATE TABLE IF NOT EXISTS user_notifications (
  id           TEXT    PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  user_id      TEXT    NOT NULL,
  kind         TEXT    NOT NULL,
  payload_json TEXT    NOT NULL DEFAULT '{}',
  created_at   INTEGER NOT NULL DEFAULT (unixepoch()),
  read_at      INTEGER
);

CREATE INDEX IF NOT EXISTS idx_user_notifications_user_created
  ON user_notifications(user_id, created_at DESC);
