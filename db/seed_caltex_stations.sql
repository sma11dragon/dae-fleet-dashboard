-- Replace placeholder stations with real Caltex stations across Peninsular Malaysia
-- Run: psql $DATABASE_URL -f db/seed_caltex_stations.sql

-- Remove old placeholder stations (transactions referencing them will use NULL via SET NULL)
DELETE FROM stations;

-- ─── 20 Real Caltex Stations — Peninsular Malaysia ────────────────────────────
INSERT INTO stations (id, company_id, name, address, lat, lng) VALUES
  -- Klang Valley
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
   'Caltex Jalan Ipoh KL',          'Jalan Ipoh, Kuala Lumpur',                   3.1788,  101.6892),
  ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001',
   'Caltex Cheras KL',              'Jalan Cheras, Kuala Lumpur',                  3.0805,  101.7265),
  ('40000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000001',
   'Caltex Bangsar KL',             'Jalan Maarof, Bangsar, Kuala Lumpur',         3.1267,  101.6736),
  ('40000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001',
   'Caltex Ampang KL',              'Jalan Ampang, Kuala Lumpur',                  3.1579,  101.7507),
  ('40000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000001',
   'Caltex Petaling Jaya SS2',      'Jalan SS2/75, Petaling Jaya, Selangor',       3.1141,  101.6270),
  ('40000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000001',
   'Caltex Damansara Utama PJ',     'Jalan PJU 1/43, Damansara Utama, Selangor',   3.1366,  101.6192),
  ('40000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000001',
   'Caltex Shah Alam Seksyen 13',   'Persiaran Selangor, Shah Alam, Selangor',     3.0852,  101.5327),
  ('40000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000001',
   'Caltex Subang Jaya USJ',        'Jalan USJ 9/5, Subang Jaya, Selangor',        3.0472,  101.5842),
  ('40000000-0000-0000-0000-000000000009', '10000000-0000-0000-0000-000000000001',
   'Caltex Puchong',                'Jalan Puchong, Puchong, Selangor',            3.0283,  101.6206),
  ('40000000-0000-0000-0000-000000000010', '10000000-0000-0000-0000-000000000001',
   'Caltex Kepong',                 'Jalan Kepong, Kepong, Kuala Lumpur',           3.2134,  101.6378),
  -- Northern Region
  ('40000000-0000-0000-0000-000000000011', '10000000-0000-0000-0000-000000000001',
   'Caltex Ipoh Jalan Sultan Azlan','Jalan Sultan Azlan Shah, Ipoh, Perak',        4.5954,  101.0878),
  ('40000000-0000-0000-0000-000000000012', '10000000-0000-0000-0000-000000000001',
   'Caltex Georgetown Penang',      'Jalan Penang, George Town, Pulau Pinang',     5.4141,  100.3295),
  ('40000000-0000-0000-0000-000000000013', '10000000-0000-0000-0000-000000000001',
   'Caltex Butterworth',            'Jalan Baru, Butterworth, Pulau Pinang',       5.3998,  100.3631),
  ('40000000-0000-0000-0000-000000000014', '10000000-0000-0000-0000-000000000001',
   'Caltex Alor Setar',             'Jalan Stadium, Alor Setar, Kedah',            6.1248,  100.3694),
  -- Southern Region
  ('40000000-0000-0000-0000-000000000015', '10000000-0000-0000-0000-000000000001',
   'Caltex Seremban',               'Jalan Rasah, Seremban, Negeri Sembilan',      2.7297,  101.9381),
  ('40000000-0000-0000-0000-000000000016', '10000000-0000-0000-0000-000000000001',
   'Caltex Melaka Tengah',          'Jalan Tun Ali, Melaka',                       2.1961,  102.2450),
  ('40000000-0000-0000-0000-000000000017', '10000000-0000-0000-0000-000000000001',
   'Caltex Johor Bahru City',       'Jalan Wong Ah Fook, Johor Bahru, Johor',      1.4653,  103.7578),
  ('40000000-0000-0000-0000-000000000018', '10000000-0000-0000-0000-000000000001',
   'Caltex Skudai JB',              'Jalan Skudai, Skudai, Johor',                 1.5320,  103.6773),
  -- East Coast
  ('40000000-0000-0000-0000-000000000019', '10000000-0000-0000-0000-000000000001',
   'Caltex Kuantan',                'Jalan Beserah, Kuantan, Pahang',              3.8131,  103.3256),
  ('40000000-0000-0000-0000-000000000020', '10000000-0000-0000-0000-000000000001',
   'Caltex Kota Bharu',             'Jalan Hamzah, Kota Bharu, Kelantan',          6.1254,  102.2381);

-- Update is_active (all active by default from schema)
UPDATE stations SET is_active = true;
