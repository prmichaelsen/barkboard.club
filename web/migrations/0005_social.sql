-- Migration 0005: FR17 social layer — barks/rebarks/yips/woofs/allow_rebarks

-- Extend posts with social kind + threading columns
ALTER TABLE posts ADD COLUMN kind TEXT
  CHECK (kind IN ('bark','rebark','quote_rebark','yip'))
  NOT NULL DEFAULT 'bark';
ALTER TABLE posts ADD COLUMN reposted_post_id TEXT REFERENCES posts(id);
ALTER TABLE posts ADD COLUMN reply_to_post_id TEXT REFERENCES posts(id);

-- Allow-rebarks flag on dogs (default on)
ALTER TABLE dogs ADD COLUMN allow_rebarks INTEGER NOT NULL DEFAULT 1;

-- Woofs (likes/favorites) — composite PK prevents double-woof
CREATE TABLE woofs (
  post_id    TEXT NOT NULL REFERENCES posts(id),
  dog_id     TEXT NOT NULL REFERENCES dogs(id),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (post_id, dog_id)
);
CREATE INDEX woofs_by_post ON woofs(post_id);
CREATE INDEX woofs_by_dog  ON woofs(dog_id);
