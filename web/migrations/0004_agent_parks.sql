-- Migration 0004: agent-ingested parks support (bark-park-researcher track)
-- Adds columns for OSM source tracking, Google Places integration,
-- structured features, and hours. Supports idempotent upsert keyed by osm_id.

ALTER TABLE parks ADD COLUMN osm_id TEXT;
ALTER TABLE parks ADD COLUMN google_place_id TEXT;
ALTER TABLE parks ADD COLUMN google_maps_url TEXT;
ALTER TABLE parks ADD COLUMN features TEXT;  -- JSON: {"fenced":true,"water":false,...}
ALTER TABLE parks ADD COLUMN hours TEXT;     -- raw OSM opening_hours string if present

CREATE UNIQUE INDEX IF NOT EXISTS parks_by_osm_id ON parks(osm_id) WHERE osm_id IS NOT NULL;
