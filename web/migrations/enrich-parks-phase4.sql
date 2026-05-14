-- Phase 4: Park metadata enrichment
-- Source: Scottsdale city website (Chaparral/Vista del Camino),
--         Phoenix.gov dog parks page (all Phoenix city dog parks are fenced),
--         OSM tags (phone numbers, barrier=fence)
-- Applied: 2026-05-14

-- Chaparral Dog Park (Scottsdale)
-- Source: https://www.scottsdaleaz.gov/parks/dog-parks — confirmed water fountains, shade,
--         3-acre grass surface. Hours: year-round 5:30am–10pm; closed Tue+Fri 8am–noon.
UPDATE parks
SET features = json_set(features,
    '$.water', true,
    '$.shade', true,
    '$.surface', 'grass',
    '$.small_dog_area', false
),
    hours = '5:30am–10pm; closed Tue+Fri 8am–noon (maintenance)'
WHERE id = 'osm:node:12646621391';

-- Vista del Camino Dog Run (Scottsdale)
-- Source: scottsdaleaz.gov — "shade trees, benches and water fountains", enclosed area.
UPDATE parks
SET features = json_set(features,
    '$.fenced', true,
    '$.water', true,
    '$.shade', true,
    '$.benches', true
)
WHERE id = 'osm:way:1252284502';

-- Northern Horizon Dog Park (Phoenix)
-- Source: phoenix.gov — "all [Phoenix dog parks] are fenced with safe, double-gated entrances"
UPDATE parks
SET features = json_set(features, '$.fenced', true)
WHERE id = 'osm:way:330176644';

-- Deem Hills Dog Park (Phoenix) — phone from OSM tags
UPDATE parks
SET phone = '+1-602-495-5458'
WHERE id = 'osm:way:486671224';

-- Paw Pup Park — surface from OSM landuse=grass tag
UPDATE parks
SET features = json_set(features, '$.surface', 'grass')
WHERE id = 'osm:way:1012722878';
