-- DFW metro dog parks — supplemental ingest 2026-05-14
-- 3 parks not captured in initial DFW batch (ingest-dfw-parks.sql):
-- Grapevine Dog Park, Scentral Dog Park (Rowlett), Rush Creek Dog Park (Arlington).
-- Idempotent: uses WHERE NOT EXISTS keyed on osm_id.

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'e57908b6-0e10-4eec-ba0f-b4cbc52c35fb', 'Grapevine Dog Park', 'Grapevine, TX', 32.8957, -97.0907, 'City of Grapevine Parks and Recreation off-leash facility with separate large dog, small dog, and shared paddocks on grass and artificial turf, open daily 5:30am–10pm.', '00000000-0000-0000-0000-000000000000', 1778750199, 'way/1202076225', '{"fenced":true,"offLeash":true,"water":true,"smallDogArea":true}', 'Mo-Su 05:30-22:00', 'osm', NULL, NULL, 1778750199
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1202076225');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'd089b3e0-ed55-4771-8ab9-38969776d52a', 'Scentral Dog Park', '4601 Cheyenne Drive, Rowlett, TX 75088', 32.8978, -96.5592, 'Rowlett''s fenced off-leash park with separate large and small dog sections on Cheyenne Drive near Lake Ray Hubbard, serving eastern DFW dog owners near Rockwall.', '00000000-0000-0000-0000-000000000000', 1778750199, 'way/675017523', '{"fenced":true,"offLeash":true,"water":true,"smallDogArea":true}', NULL, 'osm', NULL, NULL, 1778750199
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/675017523');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '04894be8-7b23-4cd9-bcfc-1897ad575a32', 'Rush Creek Dog Park', 'Arlington, TX', 32.7160, -97.1716, 'Arlington''s Rush Creek off-leash area in south Arlington with separate north and south sections for large and small dogs, a neighborhood favorite in the mid-Arlington area.', '00000000-0000-0000-0000-000000000000', 1778750199, 'way/695832504', '{"fenced":true,"offLeash":true,"water":false,"smallDogArea":true}', NULL, 'osm', NULL, NULL, 1778750199
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/695832504');
