-- Migration 0007: FR18 verified visits
-- Adds verification fields to checkins table.
-- verified_at: Unix timestamp of when verification was stamped (null = not verified)
-- verification_source: how it was verified ('geolocation', 'exif', or 'manual')
-- verified_distance_m: distance from park center at verification time (meters, not stored raw lat/lng)

ALTER TABLE checkins ADD COLUMN verified_at INTEGER;
ALTER TABLE checkins ADD COLUMN verification_source TEXT CHECK (verification_source IN ('geolocation','exif','manual'));
ALTER TABLE checkins ADD COLUMN verified_distance_m REAL;
