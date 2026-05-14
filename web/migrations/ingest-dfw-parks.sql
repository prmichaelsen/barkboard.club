-- DFW metro dog parks — OSM ingest 2026-05-14
-- 58 parks across Dallas, Fort Worth, Plano, Frisco, McKinney, Allen,
-- Carrollton, Lewisville, Irving, Denton, Arlington, Mesquite, and more.
-- Idempotent: uses WHERE NOT EXISTS keyed on osm_id.

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'c341f9c0-b234-4287-a305-39074b7b1702', 'The Falls Dog Park', 'South Floyd Road, Richardson, TX 75081', 32.9369336, -96.7479878, 'Neighborhood off-leash dog park in Richardson near South Floyd Road with a fenced area and open lawn for the Far North Dallas community.', '00000000-0000-0000-0000-000000000000', 1747217100, 'node/5686368932', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'node/5686368932');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '7b5511fd-b5c1-4996-874b-4875ae1efe4c', 'North Lakes Dog Park', 'North Elm Street, Denton, TX 76204', 33.2459957, -97.1459311, 'Denton''s flagship off-leash park on North Elm Street with multiple separate enclosures for large and small dogs, one of Denton County''s most-visited dog parks.', '00000000-0000-0000-0000-000000000000', 1747217100, 'node/8942957614', '{"fenced":true,"offLeash":true,"water":true}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'node/8942957614');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '1990c001-bc6c-4c85-a522-ae8e24285513', 'Carpenter Park Dog Park', 'Julius Schepps Freeway, Dallas, TX 75201', 32.7848367, -96.7918211, 'City of Dallas off-leash area at Carpenter Park near the Julius Schepps Freeway in East Dallas with shaded trees and open grass near Fair Park.', '00000000-0000-0000-0000-000000000000', 1747217100, 'node/10221990237', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'node/10221990237');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '253cc35f-090e-45a0-b6c0-6a901454f81d', 'The Hound Mound', 'Garden Ridge Boulevard, Flower Mound, TX 75028', 33.0027308, -97.0356835, 'Community fenced off-leash area in Flower Mound on Garden Ridge Boulevard with open green space popular with northwest DFW dog owners.', '00000000-0000-0000-0000-000000000000', 1747217100, 'node/10858281228', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'node/10858281228');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'f344a34b-6800-43c0-8dcc-49907b4619ab', 'Hurst Dog Park', 'TCC Road, Hurst, TX 76054', 32.850519, -97.1882878, 'Hurst''s community off-leash park near Tarrant County College Drive with separate large and small dog sections and a fenced layout in the mid-cities area.', '00000000-0000-0000-0000-000000000000', 1747217100, 'node/12030489765', '{"fenced":true,"offLeash":true,"water":true}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'node/12030489765');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '58c2506b-8bfe-4d60-8d12-1a398989904b', 'NorthBark Dog Park', '4899 Gramercy Oaks Drive, Dallas, TX 75287', 33.0109939, -96.8205707, 'One of Dallas''s flagship city dog parks in Far North Dallas at Gramercy Oaks Drive, with three separate sections (large dogs, small dogs, and a wading pool), water stations, shade structures, and extended hours daily except Tuesday.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/168447998', '{"fenced":true,"offLeash":true,"water":true}', 'We-Mo 05:00-23:00; Tu off', 'osm', 'https://www.dallasparks.org/Facilities/Facility/Details/NorthBark-Dog-Park-359', '+1-214-671-8001', 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/168447998');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '86743ba4-ffd3-48ac-8805-ef17176063cc', 'Wagging Tail Dog Park', 'Fawn Wood Drive, Dallas, TX 75248', 32.970486, -96.8081359, 'Dallas Parks-operated off-leash area in Far North Dallas near Fawn Wood Drive, with fenced sections and well-maintained lawn for the Prestonwood community.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/168452773', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', 'https://www.dallasparks.org/Facilities/Facility/Details/Wagging-Tail-Dog-Park-360', NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/168452773');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'afe6734b-f85d-46d1-8e7e-952f82da6981', 'Jack Carter Dog Park', 'Bluebonnet Trail, Plano, TX 75023', 33.0598144, -96.7397409, 'One of Plano''s popular off-leash parks along Bluebonnet Trail with a large fenced area and shade trees, heavily used by East Plano residents near Plano Senior High.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/279164848', '{"fenced":true,"offLeash":true,"water":true}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/279164848');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'a96db2c2-8229-484d-b6d7-9c05834ec2f2', 'Lewisville Railroad Dog Park', 'A-Train Rail Trail, Lewisville, TX 75067', 33.0306251, -96.9731344, 'Dog-friendly off-leash area alongside the A-Train commuter rail corridor in Lewisville, a unique park setting that doubles as a transit-adjacent trail stop.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/344349014', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/344349014');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '0d9c55e0-48d6-4502-82f5-fca2b74eaca0', 'Waggin'' Tails Park', '400 South MacArthur Boulevard, Coppell, TX 75019', 32.961791, -96.9589124, 'Coppell''s official off-leash dog park at 400 South MacArthur Boulevard, closed Wednesdays for maintenance, with separate large and small dog areas, benches, and a well-kept fenced layout.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/384783353', '{"fenced":true,"offLeash":true,"water":true}', '07:00-22:00; We off', 'osm', 'https://www.coppelltx.gov/government/departments/parks-recreation/coppell-dog-park', NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/384783353');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '9ccc3209-a5d2-4eae-8e83-030ae664193c', 'The Bark Park', 'Red Oak Drive, Corinth, TX 76208', 33.1514735, -97.047771, 'Corinth city dog park on Red Oak Drive near the Lake Cities area with a fenced off-leash area and open green space north of Lewisville Lake.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/399819834', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/399819834');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'c0c7e02f-3ebc-4665-a998-15646bfc19fa', 'Main Street Garden Dog Park', 'Commerce Street, Dallas, TX 75226', 32.7809452, -96.794722, 'Small but vibrant fenced off-leash area in downtown Dallas''s Main Street Garden Park, a go-to for urban dog owners in the Arts District and Deep Ellum neighborhoods.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/419480839', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/419480839');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '01881b47-1cd1-4340-84b1-fa03e6337fbc', 'Barney Wood Bark Park', 'Ivanwood Drive, Farmers Branch, TX 75234', 32.9384252, -96.8791043, 'Farmers Branch city dog park on Ivanwood Drive with a fenced off-leash area, benches, and shade trees in an easily accessible suburban park.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/427136171', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/427136171');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '3ec72844-91ba-47f3-a59d-01c6199328eb', 'White Rock Lake Dog Park', 'East Mockingbird Lane, Dallas, TX 75205', 32.8518633, -96.725396, 'Iconic off-leash area on the shores of White Rock Lake, one of Dallas''s most beloved parks, with wide open fields, shade trees, and a scenic lakeside setting popular with East Dallas dog owners.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/439763348', '{"fenced":true,"offLeash":true,"water":true}', NULL, 'osm', 'https://www.whiterockdogpark.org/', NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/439763348');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '0459c68c-e87b-40c1-ab83-8a0f1f786bdb', 'Central Bark Dog Park', 'West Warrior Trail, Grand Prairie, TX 75052', 32.6998137, -97.035488, 'Grand Prairie''s city off-leash dog park on West Warrior Trail with separate fenced sections for large and small dogs, benches, and shade in the heart of the Metroplex.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/439894873', '{"fenced":true,"offLeash":true,"water":true}', NULL, 'osm', 'https://www.gptx.org/city-government/city-departments/animal-services/dog-park', NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/439894873');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'cb3c7d46-089b-49df-9e09-5b49a1086e61', 'Tails ''N Trails Dog Park', 'Betsy Burson Drive, Arlington, TX 76002', 32.6510101, -97.0949026, 'Arlington city dog park in southeast Arlington on Betsy Burson Drive with fenced off-leash sections, water stations, and covered shade structures.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/448235473', '{"fenced":true,"offLeash":true,"water":true}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/448235473');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '622a0068-0145-4dbe-9f1b-1b558b5bf898', 'Central Commons Community Dog Park', '4711 Westside Drive, Dallas, TX 75209', 32.8296762, -96.8206857, 'Community dog park at Central Commons Park on Westside Drive in Dallas''s Love Field neighborhood, with a fenced off-leash area and picnic tables popular with northwest Dallas residents.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/448338663', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', 'https://centraldogpark.com/', NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/448338663');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'db4ad0a9-4db5-4535-84b2-5906c6eed2ea', 'Boo Boo''s Buddies Dog Park at Bob Jones Park', 'South Field Drive, Southlake, TX 76092', 32.9899216, -97.1532465, 'Premium off-leash dog park within Southlake''s Bob Jones Nature Park on South Field Drive, with separate large and small dog sections and manicured grounds in one of DFW''s most affluent suburbs.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/449446631', '{"fenced":true,"offLeash":true,"water":true,"smallDogArea":true}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/449446631');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '0b021cd6-4f86-48f7-9e9f-96ca6e7e0bd8', 'Barry Annino Bark Park', '2445 Canton Street, Dallas, TX 75201', 32.7821367, -96.7871803, 'Dallas Parks'' Bark Park Central at 2445 Canton Street in the Cedars neighborhood, one of three official city bark parks, with fenced off-leash areas and shade in a walkable urban setting.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/450893332', '{"fenced":true,"offLeash":true,"water":true}', NULL, 'osm', 'https://www.dallasparks.org/Facilities/Facility/Details/Bark-Park-Central-357', NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/450893332');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '6875f039-5f55-4765-8494-62de308c9370', 'Villages of Bear Creek Park - Off-leash Dog Area', 'Bear Creek Parkway, Euless, TX 76040', 32.8649468, -97.0692144, 'Off-leash dog area within Villages of Bear Creek Park on Bear Creek Parkway in Euless, a mid-cities community park with open lawn and shade serving the Hurst-Euless-Bedford neighborhood.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/467251417', '{"fenced":false,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/467251417');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'd2bed874-7c9c-498d-b4d3-b610140b3a24', 'K9 Corral at Craig Ranch Dog Park', 'Van Tuyl Parkway, McKinney, TX 75072', 33.1400644, -96.7145582, 'Large fenced off-leash dog park within Craig Ranch''s master-planned community in McKinney on Van Tuyl Parkway, offering well-maintained grounds and separate sections in one of North Texas''s newest growth corridors.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/493123953', '{"fenced":true,"offLeash":true,"water":true,"smallDogArea":true}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/493123953');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '355d4a51-5e0a-4f82-9af5-25c6b95a7eb6', 'ElmWoof Dog Park', '2105 South Edgefield Avenue, Dallas, TX 75224', 32.7246808, -96.8443793, 'Neighborhood community dog park in the Elmwood Historic District of South Oak Cliff at 2105 South Edgefield Avenue, with a fenced off-leash area and a strong neighborhood-association identity.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/504290782', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', 'https://www.elmwoodna.org/elmwoof', NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/504290782');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'a019009f-e3df-4ede-a96e-63fbac4e3ecf', 'City of Irving Dog Park', 'Valley View Lane, Irving, TX 75061', 32.8631233, -97.01799, 'Irving''s municipal off-leash dog park on Valley View Lane near DFW International Airport corridor, with fenced sections and an open layout for the Las Colinas and Irving Gateway areas.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/528532292', '{"fenced":true,"offLeash":true,"water":true}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/528532292');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '11bd5402-95b5-4111-8e5a-ef25ef2e8034', 'Bark Park in the City of Bedford', 'Glenbrook Court, Bedford, TX 76021', 32.8560283, -97.1357673, 'Bedford''s community off-leash park on Glenbrook Court in the mid-cities heart of the Metroplex, with fenced sections for large and small dogs and easy access for HEB-area residents.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/528537109', '{"fenced":true,"offLeash":true,"water":true,"smallDogArea":true}', NULL, 'osm', 'https://www.bedfordtx.gov/parks/barkpark/index.htm', NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/528537109');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'f708d006-8c3f-42ad-b270-cdbe34ee7556', 'Tipps Canine Hollow Dog Park', 'La Fontaine Drive, North Richland Hills, TX 76182', 32.8899544, -97.2013551, 'North Richland Hills off-leash park on La Fontaine Drive near Iron Horse Golf Course, with a fenced layout and open lawn popular with northeast Tarrant County dog owners.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/528749200', '{"fenced":true,"offLeash":true,"water":true}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/528749200');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '1fce5b22-874a-4682-b476-3443ca0a1aac', 'Central Bark', 'Estrella Drive, Irving, TX 75063', 32.9012023, -96.9364035, 'Community off-leash dog area in the Las Colinas district of Irving near Estrella Drive, a neighborhood park serving the master-planned Las Colinas urban center.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/535737006', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/535737006');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'ba8c4ae6-127f-457e-9271-927a44fb651c', 'Paws Park', 'Waters Ridge Drive, Lewisville, TX 75067', 33.0150083, -96.9678484, 'Lewisville off-leash dog park on Waters Ridge Drive with a fenced layout and open grass, conveniently located for the Hebron Road and Vista Ridge area residents.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/555299016', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/555299016');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'd38463ed-23b6-4b28-845e-193a38dc908c', 'Ruff Range Dog Park', '5335 4th Army Drive, Frisco, TX 75033', 33.122302, -96.8612921, 'Frisco''s community off-leash dog park at Central Park Athletic Complex on 4th Army Drive, with well-maintained fenced areas and modern park amenities in one of Texas''s fastest-growing cities.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/599975460', '{"fenced":true,"offLeash":true,"water":true}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/599975460');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'fe8808fb-5ef3-4595-a0bf-fd0c72a79d57', 'K9 Pointe', 'Keller Rock Art Trail, Keller, TX 76248', 32.9275017, -97.2300359, 'Off-leash dog park along the Keller Rock Art Trail with scenic trail-adjacent terrain and open grass in northern Tarrant County.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/603570794', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/603570794');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'e46256a1-4015-477c-b763-9c2be8502d0f', 'The Leash Free Zone at Town East Park', '2724 North Town East Boulevard, Mesquite, TX 75150', 32.8071227, -96.6387494, 'Mesquite''s designated leash-free dog zone at Town East Park on North Town East Boulevard, with a fenced off-leash area and open green space serving the eastern Metroplex dog community.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/640650604', '{"fenced":true,"offLeash":true,"water":true}', NULL, 'osm', 'https://www.cityofmesquite.com/1587/Leash-Free-Zone', NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/640650604');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'deb12242-482d-4435-9d92-c002cd433d39', 'Bacon''s Dog Park', 'Olympus Boulevard, Irving, TX 75063', 32.9359236, -96.9832082, 'Neighborhood off-leash park in the Las Colinas and MacArthur area of Irving on Olympus Boulevard, with a fenced area and casual community vibe.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/667658554', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/667658554');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'f66f34ab-229a-4109-8f63-8873c5f659a9', 'Buzz Fence Dog Park', 'North Cherry Lane, White Settlement, TX 76108', 32.7614212, -97.4505089, 'Off-leash dog park in White Settlement on North Cherry Lane in west Tarrant County, a no-frills fenced area serving the West Fort Worth suburban community.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/695544584', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/695544584');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'fbcc327b-1059-4cfe-a6d3-2dd1940a6d9e', 'Princeton Dog Park', 'West College Street, Princeton, TX 75407', 33.1844019, -96.5076943, 'Princeton''s community off-leash dog park on West College Street, a newer addition to Collin County''s park system serving the rapidly expanding eastern Metroplex.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/764499151', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/764499151');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '4ea9b4e3-b005-4254-ac3e-188f8f15a6fe', 'Dog Launch', 'Spencer Lane, Prosper, TX 75078', 33.2809121, -96.8021287, 'Off-leash dog park in Prosper''s Light Farms master-planned community on Spencer Lane, with a fenced area and modern amenities in one of North Texas''s fastest-developing suburbs.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/786093913', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/786093913');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'c1908555-3207-45e7-8716-07fe5f67cd9d', 'Lancaster Dog Park', 'Lions Club Park Road, Lancaster, TX 75146', 32.5862276, -96.7590319, 'Lancaster''s community off-leash dog park at Lions Club Park with a fenced area and open lawn, serving the southern Dallas County community.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/835878466', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/835878466');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'a8994a1c-b92f-4cbc-b1e3-1dcde9d3bf33', 'Lee Park', 'North Belt Line Road, Irving, TX 75063', 32.9036493, -96.9910415, 'Off-leash dog area at Lee Park in Irving near North Belt Line Road, a community green space with open lawn and shade serving the north Irving area.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/839513166', '{"fenced":false,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/839513166');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '2818d5ce-79a0-4252-a8e4-b3a9b96a71d9', 'Old Joe Dog Park', 'Farmersville, TX 75442', 33.2843426, -96.6140591, 'Off-leash community dog park in far northeast Collin County near Farmersville, serving the rural-suburban dog owner community in this outlying area of the Metroplex.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/943688962', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/943688962');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '3d5c6fa4-35c8-44af-9cdf-aa60528fc23b', 'Paws Colinas Dog Park', 'Las Colinas Boulevard, Irving, TX 75039', 32.8683896, -96.9284034, 'Off-leash dog park in the Las Colinas urban center of Irving, with a fenced area popular with corporate-district and canal-district residents of this master-planned community.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/1113505697', '{"fenced":true,"offLeash":true,"water":true}', NULL, 'osm', 'https://lascolinas.org/paws/', NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1113505697');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'd25b2098-92ac-40be-874d-57e37cf9db32', 'Bush Central Barkway', '3851 North Central Expressway, Richardson, TX 75080', 33.0035089, -96.7102192, 'Richardson''s modern off-leash dog park at 3851 North Central Expressway, named for the nearby George Bush Turnpike, with extended hours, separate large and small dog areas, and water stations adjacent to the Breckinridge Park trail system.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/1160475663', '{"fenced":true,"offLeash":true,"water":true,"smallDogArea":true}', 'Th-Tu 06:30-22:30; We 10:00-22:30', 'osm', 'https://www.cor.net/departments/parks-recreation/parks-trails/dog-park', NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1160475663');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'd7eefbae-48ee-4350-a884-1317d372e2cc', 'The Shacks Dog Park', 'Carrollton, TX 75006', 33.0573061, -96.8616091, 'Off-leash dog park in north Carrollton with a fenced area and open green space, serving the north Dallas suburb and Addison-area dog community.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/1185830309', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1185830309');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'b12100dc-b511-4cb4-b9c5-55d2090de8ad', 'Gartner Bark Park', 'Allen, TX 75002', 33.1490284, -96.7470972, 'Allen city off-leash dog park in the Gartner area with fenced sections and open lawn, serving the rapidly growing Allen and Lucas community in Collin County.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/1212411813', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1212411813');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '694985d2-740b-4818-899a-7ee2bc0a7ac4', 'Longhorn Cove Dog Park', '3317 Wagon Trail Drive, Denton, TX 76207', 33.2107743, -97.0971172, 'Community off-leash park within Denton''s Longhorn Cove neighborhood on Wagon Trail Drive with fenced areas and open green space in northwest Denton County.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/1231746243', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1231746243');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'f09a8e0a-80b7-4143-b7d2-143686bb9351', 'Spruill Dog Park', 'Farmers Branch, TX 75234', 32.9639071, -96.8274658, 'Off-leash dog park in Farmers Branch near the Carrollton border with a fenced area and casual neighborhood park setting.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/1267527982', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1267527982');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '10006dbc-ab8f-4bce-a950-34be13d3a188', '16Ten East Dog Park', '1610 East McKinney Street, Denton, TX 76209', 33.213593, -97.1094517, 'Denton off-leash park at 1610 East McKinney Street named for its address, with a fenced area serving the east Denton apartment and university-adjacent community.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/1270224635', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1270224635');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '6df0f090-6d16-4c70-ae64-56df8defa9ac', 'Timberbrook Dog Park', 'Roanoke, TX 76262', 33.1056272, -97.301812, 'Community off-leash dog park in Roanoke''s Timberbrook neighborhood in northwest Tarrant County, with a fenced area and open green space in this growing suburban community.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/1273139653', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1273139653');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '7c4f0b34-b18c-48d7-b084-69a16767e0ea', 'Copeland Dog Park', '2757 Creek Crossing Road, Mesquite, TX 75181', 32.7473591, -96.5619198, 'Mesquite''s Copeland dog park at 2757 Creek Crossing Road with fenced off-leash sections and open lawn, serving east Dallas County residents in the southeast Metroplex.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/1281946177', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1281946177');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'b378e13b-7c4e-4f3c-8f8f-32c9afdffb77', 'Bob Woodruff Dog Park', '2300 Shiloh Road, Plano, TX 75074', 33.0297223, -96.6634354, 'Plano''s Bob Woodruff Park off-leash area at 2300 Shiloh Road with fenced sections, shade trees, and open terrain near Spring Creek Preserve, one of Plano''s most popular nature parks.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/1307867228', '{"fenced":true,"offLeash":true,"water":true,"smallDogArea":true}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1307867228');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '5a37f3cb-3ab6-423f-961a-b7a1b229deee', 'Burleson Bark Park', '616 Memorial Plaza, Burleson, TX 76028', 32.537563, -97.3063532, 'Burleson''s city off-leash dog park at Memorial Plaza with separate large and small dog areas, water stations, and a well-maintained fenced layout at the southern edge of the DFW Metroplex.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/1329395986', '{"fenced":true,"offLeash":true,"water":true,"smallDogArea":true}', NULL, 'osm', 'https://www.burlesontx.com/2462/Burleson-Bark-Park', NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1329395986');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'e5e4017c-760f-48e9-b054-09b59bb69dab', 'Mutts Dog Park', 'East Dallas, TX 75204', 32.8056998, -96.7953084, 'Off-leash dog area in East Dallas near White Rock Creek with an open, informal layout popular with the urban dog crowd in this walkable east Dallas neighborhood.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/1349583665', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1349583665');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '908abefa-0e40-4e87-a10e-a43d30392f88', 'Luxia Dog Park', 'McKinney, TX 75072', 33.1385748, -96.7179072, 'Community off-leash dog park in McKinney''s Luxia neighborhood with a fenced area and open green space in this growing Collin County community.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/1374917890', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1374917890');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '8f766502-715d-4855-a80b-636f4c13b0e1', 'Cyan Dog Park', 'Allen, TX 75002', 33.135246, -96.7304187, 'Off-leash dog park in Allen''s Cyan community with a fenced area serving the master-planned north Allen community in Collin County.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/1376351367', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1376351367');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '584dc38a-86f6-4c90-a247-d4b0a77e9cde', 'Arise Dog Park', 'Allen, TX 75002', 33.1306621, -96.7304899, 'Community fenced off-leash park in Allen''s Arise neighborhood with open green space, serving the active residential community in this growing Collin County suburb.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/1376351370', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1376351370');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '33a66e4f-9be1-4f4f-8991-b9ff2c1ad109', 'Mans Best Field Dog Park', '610 West Broad Street, Mansfield, TX 76063', 32.5655677, -97.1491163, 'Mansfield''s city off-leash dog park at 610 West Broad Street with fenced large and small dog areas, water stations, and benches in this southern Tarrant County city.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/1409735817', '{"fenced":true,"offLeash":true,"water":true,"smallDogArea":true}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1409735817');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'cc65794e-beab-4404-9e5b-dc15c20373bc', 'Heritage Towne Dog Park', 'Mansfield, TX 76063', 32.5188561, -97.072565, 'Off-leash dog park in the Heritage Towne area of Mansfield in southern Tarrant County, with a fenced layout and community park amenities.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/1414451320', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1414451320');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '158257b2-b8a0-48c2-a9c2-d39bdb79fff7', 'Lakeside Village Dog Park', 'Euless, TX 76039', 32.9885474, -97.0663913, 'Off-leash dog park in Euless''s Lakeside Village area near the Triangle intersection of DFW mid-cities, with a fenced area and community park setting.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/1414665365', '{"fenced":true,"offLeash":true,"water":false}', NULL, 'osm', NULL, NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1414665365');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '5d048653-5a87-419f-8805-3ef6ec26c376', 'Calhound Dog Park', '419 East Annie Street, Fort Worth, TX 76104', 32.738774, -97.3228679, 'City of Fort Worth off-leash dog park at 419 East Annie Street near the Calmont neighborhood, one of Fort Worth''s city-operated dog parks with fenced sections and shade.', '00000000-0000-0000-0000-000000000000', 1747217100, 'way/1472029909', '{"fenced":true,"offLeash":true,"water":true}', NULL, 'osm', 'https://www.fortworthtexas.gov/departments/parks/services/dog-parks/calhound-dog-park', NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'way/1472029909');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT '658ed5d8-b400-4d26-acd5-93cb27eaff0b', 'K-9 Kastle', '2333 Briarhill Boulevard, Highland Village, TX 75077', 33.0778351, -97.0646133, 'Highland Village''s beloved off-leash dog park at 2333 Briarhill Boulevard, widely regarded as one of the best in DFW, with separate large and small dog sections, water features, benches, and a Thursday closure for maintenance.', '00000000-0000-0000-0000-000000000000', 1747217100, 'relation/12912016', '{"fenced":true,"offLeash":true,"water":true,"smallDogArea":true}', 'Mo-We,Fr-Su 06:00-23:00; Th off', 'osm', 'https://www.highlandvillage.org/908/K-9-Kastle', '+1-972-317-6551', 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'relation/12912016');

INSERT INTO parks (id, name, address_text, lat, lng, notes, created_by_user_id, created_at, osm_id, features, hours, source, source_ref, phone, updated_at)
SELECT 'be114bd3-6c80-40a6-80db-1d487adacbf8', 'Wiggly Field Dog Park', '1760 Ryan Road, Denton, TX 76210', 33.1551671, -97.1169795, 'City of Denton''s Wiggly Field off-leash park at 1760 Ryan Road with daily hours, fenced sections for large and small dogs, and water stations in south Denton.', '00000000-0000-0000-0000-000000000000', 1747217100, 'relation/12912954', '{"fenced":true,"offLeash":true,"water":true,"smallDogArea":true}', 'Mo-Su 07:00-22:00', 'osm', 'https://www.cityofdenton.com/en-us/all-departments/quality-of-life/parks-recreation-(1)/parks-trails/dog-parks', NULL, 1747217100
WHERE NOT EXISTS (SELECT 1 FROM parks WHERE osm_id = 'relation/12912954');
