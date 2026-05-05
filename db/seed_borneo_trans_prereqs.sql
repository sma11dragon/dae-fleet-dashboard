-- Prereqs for Borneo Trans migration
-- 1. PETROS + XCEL fuel companies
-- 2. PETROS stations 021–032 (Sarawak)
-- 3. XCEL stations 033–040 (Sabah & Sarawak)
-- 4. Borneo Trans fleet company (006)
-- 5. Borneo Trans FLEET_ADMIN user (007)
-- 6. Real bcrypt hashes for all seed users (Password123!)

-- ─── Fuel companies ───────────────────────────────────────────────────────────
INSERT INTO companies (id, name, type, status, registration_no, email, branding) VALUES
  ('10000000-0000-0000-0000-000000000003','PETROS Sarawak','fuel_company','active','202301034567',
   'ops@petros.com.my','{"primaryColor":"#005DAA","accentColor":"#FFD700","bgColor":"#0A0F1E","logoUrl":"/logos/petros_logo.png","fontFamily":"Inter","companyName":"PETROS"}'),
  ('10000000-0000-0000-0000-000000000004','XCEL Petroleum','fuel_company','active','201901078901',
   'ops@xcel.com.my','{"primaryColor":"#E31E24","accentColor":"#F59E0B","bgColor":"#0A0F1E","logoUrl":"/logos/xcel_logo.jpg","fontFamily":"Inter","companyName":"XCEL"}')
ON CONFLICT (id) DO NOTHING;

-- ─── PETROS MFS stations 021–032 (Sarawak) ───────────────────────────────────
INSERT INTO stations (id, company_id, name, address, lat, lng, is_active) VALUES
  ('40000000-0000-0000-0000-000000000021','10000000-0000-0000-0000-000000000003','PETROS MFS Kuching Kota Samarahan','Jalan Datuk Mohammad Musa, Kota Samarahan, Sarawak',1.4850,110.4600,true),
  ('40000000-0000-0000-0000-000000000022','10000000-0000-0000-0000-000000000003','PETROS MFS Kuching Batu Kawa','Jalan Batu Kawa, Kuching, Sarawak',1.5100,110.2800,true),
  ('40000000-0000-0000-0000-000000000023','10000000-0000-0000-0000-000000000003','PETROS MFS Kuching Matang','Jalan Matang, Kuching, Sarawak',1.5700,110.3100,true),
  ('40000000-0000-0000-0000-000000000024','10000000-0000-0000-0000-000000000003','PETROS MFS Sibu Jalan Oya','Jalan Oya, Sibu, Sarawak',2.2900,111.8300,true),
  ('40000000-0000-0000-0000-000000000025','10000000-0000-0000-0000-000000000003','PETROS MFS Sibu Jalan Lanang','Jalan Lanang, Sibu, Sarawak',2.3100,111.8500,true),
  ('40000000-0000-0000-0000-000000000026','10000000-0000-0000-0000-000000000003','PETROS MFS Bintulu Jalan Tun Hussein Onn','Jalan Tun Hussein Onn, Bintulu, Sarawak',3.1700,113.0400,true),
  ('40000000-0000-0000-0000-000000000027','10000000-0000-0000-0000-000000000003','PETROS MFS Bintulu Kidurong','Jalan Kidurong, Bintulu, Sarawak',3.2100,113.1000,true),
  ('40000000-0000-0000-0000-000000000028','10000000-0000-0000-0000-000000000003','PETROS MFS Miri Jalan Merpati','Jalan Merpati, Miri, Sarawak',4.3900,113.9800,true),
  ('40000000-0000-0000-0000-000000000029','10000000-0000-0000-0000-000000000003','PETROS MFS Miri Lutong','Jalan Lutong, Miri, Sarawak',4.4200,114.0100,true),
  ('40000000-0000-0000-0000-000000000030','10000000-0000-0000-0000-000000000003','PETROS MFS Sri Aman','Jalan Council, Sri Aman, Sarawak',1.2350,111.4620,true),
  ('40000000-0000-0000-0000-000000000031','10000000-0000-0000-0000-000000000003','PETROS MFS Mukah','Jalan Hospital, Mukah, Sarawak',2.8960,112.0830,true),
  ('40000000-0000-0000-0000-000000000032','10000000-0000-0000-0000-000000000003','PETROS MFS Limbang','Jalan Bangkita, Limbang, Sarawak',4.7470,115.0060,true)
ON CONFLICT (id) DO NOTHING;

-- ─── XCEL PCS stations 033–040 (Sabah & Sarawak) ─────────────────────────────
INSERT INTO stations (id, company_id, name, address, lat, lng, is_active) VALUES
  ('40000000-0000-0000-0000-000000000033','10000000-0000-0000-0000-000000000004','XCEL PCS Kota Kinabalu Kepayan','Jalan Kepayan, Kota Kinabalu, Sabah',5.9600,116.0600,true),
  ('40000000-0000-0000-0000-000000000034','10000000-0000-0000-0000-000000000004','XCEL PCS Kota Kinabalu Tuaran','Jalan Tuaran, Kota Kinabalu, Sabah',6.1800,116.2200,true),
  ('40000000-0000-0000-0000-000000000035','10000000-0000-0000-0000-000000000004','XCEL PCS Sandakan Mile 4','Jalan Utama, Sandakan, Sabah',5.8400,118.1000,true),
  ('40000000-0000-0000-0000-000000000036','10000000-0000-0000-0000-000000000004','XCEL PCS Kota Kinabalu Airport','Jalan Lapangan Terbang Lama, Kota Kinabalu, Sabah',5.9370,116.0510,true),
  ('40000000-0000-0000-0000-000000000037','10000000-0000-0000-0000-000000000004','XCEL PCS Tawau Jalan Bunga','Jalan Bunga, Tawau, Sabah',4.2480,117.8920,true),
  ('40000000-0000-0000-0000-000000000038','10000000-0000-0000-0000-000000000004','XCEL PCS Beaufort','Jalan Masjid, Beaufort, Sabah',5.3590,115.7490,true),
  ('40000000-0000-0000-0000-000000000039','10000000-0000-0000-0000-000000000004','XCEL PCS Kuching Batu Kawah','Jalan Batu Kawah, Kuching, Sarawak',1.4700,110.2600,true),
  ('40000000-0000-0000-0000-000000000040','10000000-0000-0000-0000-000000000004','XCEL PCS Miri Permyjaya','Permy Jaya, Miri, Sarawak',4.3500,113.9500,true)
ON CONFLICT (id) DO NOTHING;

-- ─── Borneo Trans fleet company ───────────────────────────────────────────────
INSERT INTO fleet_companies (id, fuel_company_id, name, status, email, credit_limit_myr) VALUES
  ('20000000-0000-0000-0000-000000000006','10000000-0000-0000-0000-000000000003',
   'Borneo Trans Sdn Bhd','active','fleet@borneotrns.com.my',70000.00)
ON CONFLICT (id) DO NOTHING;

-- ─── Borneo Trans FLEET_ADMIN (Ambrose Tinggom) ───────────────────────────────
INSERT INTO users (id, email, password_hash, full_name, role, company_id, fleet_company_id) VALUES
  ('30000000-0000-0000-0000-000000000007','admin@borneotrns.com.my',
   '$2b$12$cnJRlKh4fzyp.is9KLSHK.hjGvUp4HhWYvQsS1V9Nrw6UqS1tcktW',
   'Ambrose Tinggom','FLEET_ADMIN',NULL,'20000000-0000-0000-0000-000000000006')
ON CONFLICT (id) DO NOTHING;

-- ─── Real bcrypt hashes for all seed users (Password123!) ────────────────────
UPDATE users SET password_hash = '$2b$12$cnJRlKh4fzyp.is9KLSHK.hjGvUp4HhWYvQsS1V9Nrw6UqS1tcktW'
WHERE password_hash LIKE '$2b$12$placeholder%';
