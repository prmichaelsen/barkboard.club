-- Migration 0001: barkboard app domain schema
-- better-auth tables (user, session, account, verification) are managed by
-- better-auth's own migration CLI and will run in a separate step.
-- This file creates the application-domain tables only.

CREATE TABLE dogs (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  breed TEXT,
  age_years INTEGER,
  photo_url TEXT,
  bio TEXT,
  favorite_stick TEXT,
  nemesis TEXT,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX dogs_by_owner ON dogs(owner_user_id);

CREATE TABLE parks (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address_text TEXT NOT NULL,
  lat REAL,
  lng REAL,
  notes TEXT,
  created_by_user_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE checkins (
  id TEXT PRIMARY KEY,
  dog_id TEXT NOT NULL REFERENCES dogs(id),
  park_id TEXT NOT NULL REFERENCES parks(id),
  arrived_at INTEGER NOT NULL,
  departed_at INTEGER,
  eta_label TEXT NOT NULL CHECK (eta_label IN ('here_now','in_5min','in_15min','in_30min','in_1hour')),
  vibe_note TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX checkins_active_by_park ON checkins(park_id, arrived_at) WHERE departed_at IS NULL;
CREATE INDEX checkins_by_dog ON checkins(dog_id, arrived_at DESC);

CREATE TABLE posts (
  id TEXT PRIMARY KEY,
  dog_id TEXT NOT NULL REFERENCES dogs(id),
  text TEXT NOT NULL CHECK (length(text) <= 1000),
  photo_url TEXT,
  park_id TEXT REFERENCES parks(id),
  created_at INTEGER NOT NULL,
  deleted_at INTEGER
);
CREATE INDEX posts_by_dog ON posts(dog_id, created_at DESC) WHERE deleted_at IS NULL;

CREATE TABLE reports (
  id TEXT PRIMARY KEY,
  park_id TEXT NOT NULL REFERENCES parks(id),
  reporter_dog_id TEXT NOT NULL REFERENCES dogs(id),
  kind TEXT NOT NULL CHECK (kind IN ('flooded','closed','aggressive_dog','crowded','treats','shady_spot_open')),
  note TEXT,
  photo_url TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  cleared_at INTEGER,
  upvotes INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX reports_active_by_park ON reports(park_id, kind, expires_at) WHERE cleared_at IS NULL;

CREATE TABLE report_upvotes (
  report_id TEXT NOT NULL REFERENCES reports(id),
  dog_id TEXT NOT NULL REFERENCES dogs(id),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (report_id, dog_id)
);

CREATE TABLE sniffs (
  dog_a_id TEXT NOT NULL REFERENCES dogs(id),
  dog_b_id TEXT NOT NULL REFERENCES dogs(id),
  status TEXT NOT NULL CHECK (status IN ('pending','mutual')),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (dog_a_id, dog_b_id),
  CHECK (dog_a_id < dog_b_id)
);
CREATE INDEX sniffs_by_a ON sniffs(dog_a_id);
CREATE INDEX sniffs_by_b ON sniffs(dog_b_id);

-- NOTE: bark_buddies (FR16) deferred to post-design-spec realignment wave.
-- Will land as a separate migration once semantics are settled.

CREATE TABLE invites (
  token TEXT PRIMARY KEY,
  owner_dog_id TEXT NOT NULL REFERENCES dogs(id),
  created_at INTEGER NOT NULL,
  expires_at INTEGER,
  used_count INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX invites_by_dog ON invites(owner_dog_id);
