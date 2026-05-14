-- Migration 0016: user_park_favorites — users bookmark parks for condition alerts
-- No FK constraint on user_id or park_id — consistent with other app tables
-- (avoids D1 FK enforcement issues documented in migration 0012).

CREATE TABLE IF NOT EXISTS user_park_favorites (
  user_id      TEXT    NOT NULL,
  park_id      TEXT    NOT NULL,
  favorited_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (user_id, park_id)
);

CREATE INDEX IF NOT EXISTS idx_user_park_favorites_user
  ON user_park_favorites(user_id);

CREATE INDEX IF NOT EXISTS idx_user_park_favorites_park
  ON user_park_favorites(park_id);
