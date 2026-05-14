-- Austin TX metro dog parks ingestion
-- Source: OpenStreetMap Overpass API (leisure=dog_park), bbox 29.9,-98.1,30.7,-97.3
-- Coverage: Austin, Round Rock, Cedar Park, Georgetown, Pflugerville, Bee Cave, Hutto
-- 22 parks inserted. Run: 2026-05-14
-- Uses INSERT OR REPLACE keyed by osm_id (UNIQUE INDEX). Safe to re-run.

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:167873906','Willow Bend Dog Park','2801 Sauls Drive, Austin, TX 78728',30.45553,-97.68115,'Fenced off-leash dog park managed by Wells Branch Municipal Utility District in the Wells Branch neighborhood of North Austin.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/167873906','{"fenced":true,"leash_off":true}',NULL,'osm','https://www.openstreetmap.org/way/167873906',NULL,'2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:192348572','Dog Depot Dog Park','800 Deerfoot Drive, Round Rock, TX 78664',30.51008,-97.66593,'City of Round Rock off-leash dog park with separate large and small dog areas at Deerfoot Drive. Seasonal hours vary between summer and winter.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/192348572','{"fenced":true,"leash_off":true,"small_dog_area":true}','Apr 1–Oct 1: 6am–8pm; Oct 2–Mar 31: 6am–6pm','osm','https://www.openstreetmap.org/way/192348572','+1-512-218-5540','2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:268153954','Cedar Bark Park','Cedar Park, TX',30.51934,-97.86945,'Community off-leash dog park in Cedar Park, TX, serving residents in the NW Austin suburb.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/268153954','{"fenced":true,"leash_off":true}',NULL,'osm','https://www.openstreetmap.org/way/268153954',NULL,'2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:547768510','Bark Park (Georgetown)','151 Holly Street, Georgetown, TX 78626',30.64386,-97.66794,'City of Georgetown off-leash dog park on Holly Street near the historic downtown square, operated by Georgetown Parks & Recreation.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/547768510','{"fenced":true,"leash_off":true}',NULL,'osm','https://www.openstreetmap.org/way/547768510','+1-512-930-3595','2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:557504143','Bark Park (Pflugerville)','19417 Murchison Ridge, Pflugerville, TX 78660',30.47279,-97.58468,'City of Pflugerville off-leash dog park on Murchison Ridge in the Stone Hill neighborhood of east Pflugerville.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/557504143','{"fenced":true,"leash_off":true}','6am–10pm daily','osm','https://www.openstreetmap.org/way/557504143',NULL,'2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:1152640583','Bee Cave Dog Park','13676 Bee Cave Pkwy, Bee Cave, TX 78738',30.31074,-97.95172,'City of Bee Cave off-leash dog park on Bee Cave Pkwy near the Hill Country Galleria, managed by Bee Cave Parks & Recreation.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/1152640583','{"fenced":true,"leash_off":true}',NULL,'osm','https://www.openstreetmap.org/way/1152640583','+1-512-767-6617','2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:1242342398','Morning Star Dog Park','101 Ridgeview Court, Georgetown, TX 78628',30.64905,-97.81790,'Fenced dog park in Georgetown''s Morning Star community on the NW edge of Georgetown, near Lake Georgetown.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/1242342398','{"fenced":true,"leash_off":true}',NULL,'osm','https://www.openstreetmap.org/way/1242342398',NULL,'2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:1018549167','Mill Run DOLA','Austin, TX (Anderson Mill area)',30.45193,-97.80336,'Dog off-leash area managed by Anderson Mill Limited District in NW Austin. Parking on site; district access for local residents.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/1018549167','{"fenced":true,"leash_off":true,"parking":true}',NULL,'osm','https://www.openstreetmap.org/way/1018549167',NULL,'2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:1169724233','Dog Ranch at Garey Park','Georgetown, TX (Garey Park)',30.59724,-97.79773,'Off-leash dog area within Georgetown''s Garey Park, a large multi-use park on the NW edge of Georgetown with wooded trails and open space.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/1169724233','{"fenced":true,"leash_off":true}',NULL,'osm','https://www.openstreetmap.org/way/1169724233',NULL,'2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:1308541348','Double Creek Bark Park','Austin, TX (South Austin, Double Creek area)',30.14493,-97.79975,'City of Austin off-leash dog park in South Austin''s Double Creek neighborhood near Slaughter Lane.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/1308541348','{"fenced":true,"leash_off":true}',NULL,'osm','https://www.openstreetmap.org/way/1308541348',NULL,'2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:1213651725','Onion Creek Dog Park','Austin, TX (South Austin, Onion Creek area)',30.17215,-97.74254,'Off-leash dog park in South Austin near Onion Creek Metropolitan Park, popular with residents along the Slaughter Lane corridor.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/1213651725','{"fenced":true,"leash_off":true}',NULL,'osm','https://www.openstreetmap.org/way/1213651725',NULL,'2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:node:6160675397','Walnut Creek Off-Leash Area','Austin, TX (Walnut Creek Metropolitan Park, N Lamar area)',30.40056,-97.68325,'Large unfenced off-leash area within Walnut Creek Metropolitan Park in North Austin, extending from Park Road through forested parkland to Walnut Creek.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','node/6160675397','{"fenced":false,"leash_off":true}',NULL,'osm','https://www.openstreetmap.org/node/6160675397',NULL,'2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:1266285544','Barkton Creek Dog Park','Austin, TX (SW Austin)',30.25440,-97.79799,'Off-leash dog park in SW Austin; the Detention Pawnd nickname references the adjacent stormwater retention feature. Fully fenced.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/1266285544','{"fenced":true,"leash_off":true}',NULL,'osm','https://www.openstreetmap.org/way/1266285544',NULL,'2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:relation:13348801','Fox Hill Dog Park','Austin, TX (SW Austin, Fox Hill area)',30.23433,-97.91801,'Neighborhood off-leash dog park in the Fox Hill area of SW Austin, near the Barton Creek and Bee Cave Road corridor.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','relation/13348801','{"fenced":true,"leash_off":true}',NULL,'osm','https://www.openstreetmap.org/relation/13348801',NULL,'2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:1170408773','Rancho Sienna Dog Park','Georgetown, TX (NW Georgetown, Rancho Sienna community)',30.62191,-97.81093,'Fenced off-leash dog park in Georgetown''s Rancho Sienna master-planned community on the NW edge of town.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/1170408773','{"fenced":true,"leash_off":true}',NULL,'osm','https://www.openstreetmap.org/way/1170408773',NULL,'2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:835070216','Elizabeth Dog Park','Austin, TX (NW Austin, Anderson Mill area)',30.47685,-97.78889,'Fenced off-leash dog park in NW Austin near the Anderson Mill and Lake Travis area; wheelchair accessible.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/835070216','{"fenced":true,"leash_off":true,"wheelchair":true}',NULL,'osm','https://www.openstreetmap.org/way/835070216',NULL,'2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:1450078533','Muir Lake Dog Park','Austin, TX (NW Austin, Muir Lake community)',30.48310,-97.81064,'Community dog park in the Muir Lake neighborhood of NW Austin, near Spicewood Springs Road and Anderson Mill.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/1450078533','{"fenced":true,"leash_off":true}',NULL,'osm','https://www.openstreetmap.org/way/1450078533',NULL,'2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:954074129','Stone Hill Small Dog Park','Pflugerville, TX (Stone Hill area)',30.46840,-97.60561,'Dedicated small-dog off-leash section in the Stone Hill area of Pflugerville, paired with an adjacent large-dog park.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/954074129','{"fenced":true,"leash_off":true,"small_dog_area":true}',NULL,'osm','https://www.openstreetmap.org/way/954074129',NULL,'2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:954074130','Stone Hill Large Dog Park','Pflugerville, TX (Stone Hill area)',30.46885,-97.60544,'Large-dog off-leash section in the Stone Hill area of Pflugerville, paired with an adjacent small-dog park.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/954074130','{"fenced":true,"leash_off":true}',NULL,'osm','https://www.openstreetmap.org/way/954074130',NULL,'2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:1484374101','Brushy Creek Dog Park','200 County Road 197, Hutto, TX 78634',30.50864,-97.55006,'Fully fenced off-leash dog park in Hutto (NE of Round Rock) with an active community; check @huttodogpark on Facebook and Instagram for events.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/1484374101','{"fenced":true,"leash_off":true}',NULL,'osm','https://www.openstreetmap.org/way/1484374101',NULL,'2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:381790192','Yard Bar','6700 Burnet Road, Austin, TX',30.34303,-97.73920,'Popular North Central Austin outdoor bar and restaurant with its own fenced on-site dog park; dogs welcome throughout the large outdoor space.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/381790192','{"fenced":true,"leash_off":true,"outdoor_seating":true,"wheelchair":true}','Sun–Wed 12pm–9pm; Thu–Sat 12pm–10pm','osm','https://www.openstreetmap.org/way/381790192','+1-512-900-3773','2026-05-14T09:00:00Z');

INSERT OR REPLACE INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at) VALUES
('osm:way:1330781830','Mutts Cantina','Austin, TX (NW Austin, near Anderson Mill Rd)',30.47304,-97.79369,'Dog-friendly bar and restaurant with fenced off-leash dog run in NW Austin; combines off-leash time with food and drinks.','00000000-0000-0000-0000-000000000000','2026-05-14T09:00:00Z','way/1330781830','{"fenced":true,"leash_off":true,"outdoor_seating":true}',NULL,'osm','https://www.openstreetmap.org/way/1330781830',NULL,'2026-05-14T09:00:00Z');
