-- Migration 0006: DR17 revised — drop Google ecosystem columns, add source tracking
-- google_place_id and google_maps_url dropped: Google billing disabled; ecosystem excluded.
-- source + source_ref added for source-agnostic ingestion per DR17.
-- phone + updated_at added to match DR15 final schema.

ALTER TABLE parks DROP COLUMN google_place_id;
ALTER TABLE parks DROP COLUMN google_maps_url;
ALTER TABLE parks ADD COLUMN source TEXT;
ALTER TABLE parks ADD COLUMN source_ref TEXT;
ALTER TABLE parks ADD COLUMN phone TEXT;
ALTER TABLE parks ADD COLUMN updated_at INTEGER;

-- Backfill source for the 2 existing OSM-sourced parks
UPDATE parks SET source = 'osm' WHERE osm_id IS NOT NULL AND source IS NULL;
