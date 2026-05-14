-- Migration 0010: owner-as-linking-primitive
--
-- Sniff edges and bark-buddy subscriptions are semantically owner-to-owner,
-- not dog-to-dog. A sniff event between two dogs resolves to a social link
-- between their owners; a bark-buddy subscription is "listen to this owner's
-- pack", not "listen to this specific dog".
--
-- Add owner_id columns to both tables so queries can resolve relationships at
-- the owner level without joining through dogs at query time.
-- Existing dog_id columns are PRESERVED for backward compatibility.
-- UI labels remain dog-centric; owner-level is implementation only.

-- ── sniffs ────────────────────────────────────────────────────────────────────
-- owner_a_id = owner of dog_a_id, owner_b_id = owner of dog_b_id.
-- Ordering note: dog_a_id < dog_b_id (lexicographic) is maintained by app layer;
-- owner_a/owner_b follow the same slot (owner_a is the owner of whichever dog is
-- in slot a), NOT sorted by owner id.

ALTER TABLE sniffs ADD COLUMN owner_a_id TEXT;
ALTER TABLE sniffs ADD COLUMN owner_b_id TEXT;

CREATE INDEX sniffs_by_owner_a ON sniffs(owner_a_id);
CREATE INDEX sniffs_by_owner_b ON sniffs(owner_b_id);
-- Composite for "are these two owners connected?" lookups
CREATE INDEX sniffs_owners_pair ON sniffs(owner_a_id, owner_b_id);

-- Backfill: resolve owning user for each dog slot
UPDATE sniffs
SET
  owner_a_id = (SELECT owner_user_id FROM dogs WHERE id = sniffs.dog_a_id),
  owner_b_id = (SELECT owner_user_id FROM dogs WHERE id = sniffs.dog_b_id);

-- ── bark_buddies ──────────────────────────────────────────────────────────────
-- broadcaster_owner_id = owner of broadcaster_dog_id
-- audience_owner_id    = owner of audience_dog_id
--
-- Fan-out semantics after this migration:
--   "listen to Rex" → audience_owner subscribes to broadcaster_owner's ENTIRE pack.
--   Any dog belonging to broadcaster_owner triggers a presence notification for
--   all active dogs of audience_owner (not just the originally-linked dog pair).

ALTER TABLE bark_buddies ADD COLUMN broadcaster_owner_id TEXT;
ALTER TABLE bark_buddies ADD COLUMN audience_owner_id TEXT;

CREATE INDEX bark_buddies_by_broadcaster_owner ON bark_buddies(broadcaster_owner_id);
CREATE INDEX bark_buddies_by_audience_owner ON bark_buddies(audience_owner_id);
-- Composite for feed fan-out: "does this owner broadcast to that audience owner?"
CREATE INDEX bark_buddies_owners_pair ON bark_buddies(broadcaster_owner_id, audience_owner_id);

-- Backfill: resolve owning user for each dog slot
UPDATE bark_buddies
SET
  broadcaster_owner_id = (SELECT owner_user_id FROM dogs WHERE id = bark_buddies.broadcaster_dog_id),
  audience_owner_id    = (SELECT owner_user_id FROM dogs WHERE id = bark_buddies.audience_dog_id);
