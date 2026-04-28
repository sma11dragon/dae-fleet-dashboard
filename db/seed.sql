-- DAE Fleet Dashboard — Seed Data
-- 2 fuel companies, 5 fleet companies, 20 drivers, 50 vehicles, 500 transactions

-- ─── Fuel Companies ───────────────────────────────────────────────────────────
INSERT INTO companies (id, name, type, status, registration_no, email, branding) VALUES
  ('10000000-0000-0000-0000-000000000001', 'DAE Energy Sdn Bhd', 'fuel_company', 'active', '202001012345',
   'ops@dae.com.my',
   '{"primaryColor":"#3B82F6","accentColor":"#10B981","bgColor":"#0A0F1E","logoUrl":"/logos/dae-logo.png","fontFamily":"Inter","companyName":"DAE Energy"}'),
  ('10000000-0000-0000-0000-000000000002', 'PetroMas Fuel Network', 'fuel_company', 'active', '201801056789',
   'ops@petromas.com.my',
   '{"primaryColor":"#EF4444","accentColor":"#F59E0B","bgColor":"#0A0F1E","logoUrl":null,"fontFamily":"Roboto","companyName":"PetroMas"}');

-- ─── Fleet Companies ──────────────────────────────────────────────────────────
INSERT INTO fleet_companies (id, fuel_company_id, name, status, email, credit_limit_myr) VALUES
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
   'KL Express Logistics', 'active', 'fleet@klexpress.com', 50000.00),
  ('20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001',
   'MegaTrans Distribution', 'active', 'fleet@megatrans.com', 80000.00),
  ('20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002',
   'Rapid Courier Services', 'active', 'fleet@rapidcourier.com', 30000.00),
  ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000002',
   'Northern Freight Sdn Bhd', 'active', 'fleet@nfreight.com', 60000.00),
  ('20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000001',
   'Green Mile Haulage', 'active', 'fleet@greenmile.com', 45000.00);

-- ─── Users ────────────────────────────────────────────────────────────────────
-- Password: "Password123!" (bcrypt hash placeholder — replace via app registration)
INSERT INTO users (id, email, password_hash, full_name, role, company_id, fleet_company_id) VALUES
  -- SUPER_ADMIN
  ('30000000-0000-0000-0000-000000000001', 'admin@dae.com.my',
   '$2b$12$placeholder_super_admin_hash', 'DAE Super Admin', 'SUPER_ADMIN', NULL, NULL),
  -- COMPANY_ADMIN (DAE Energy)
  ('30000000-0000-0000-0000-000000000002', 'company@dae.com.my',
   '$2b$12$placeholder_company_admin_hash', 'Ahmad Razif', 'COMPANY_ADMIN',
   '10000000-0000-0000-0000-000000000001', NULL),
  -- FLEET_ADMIN per fleet company
  ('30000000-0000-0000-0000-000000000003', 'admin@klexpress.com',
   '$2b$12$placeholder_fleet_admin_hash', 'Lim Boon Kiat', 'FLEET_ADMIN',
   NULL, '20000000-0000-0000-0000-000000000001'),
  ('30000000-0000-0000-0000-000000000004', 'admin@megatrans.com',
   '$2b$12$placeholder_fleet_admin_hash', 'Siti Rahayu', 'FLEET_ADMIN',
   NULL, '20000000-0000-0000-0000-000000000002'),
  ('30000000-0000-0000-0000-000000000005', 'admin@rapidcourier.com',
   '$2b$12$placeholder_fleet_admin_hash', 'Kumar Selvam', 'FLEET_ADMIN',
   NULL, '20000000-0000-0000-0000-000000000003'),
  -- FLEET_MANAGER
  ('30000000-0000-0000-0000-000000000006', 'manager@klexpress.com',
   '$2b$12$placeholder_fleet_mgr_hash', 'Tan Wei Siang', 'FLEET_MANAGER',
   NULL, '20000000-0000-0000-0000-000000000001');

-- ─── Stations ─────────────────────────────────────────────────────────────────
INSERT INTO stations (id, company_id, name, address, lat, lng) VALUES
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
   'DAE Station KL Sentral', 'Brickfields, Kuala Lumpur', 3.1339, 101.6869),
  ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001',
   'DAE Station Petaling Jaya', 'Jalan Utama, Petaling Jaya', 3.1073, 101.6067),
  ('40000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002',
   'PetroMas Cheras', 'Jalan Cheras, Kuala Lumpur', 3.0780, 101.7260),
  ('40000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000001',
   'DAE Station Shah Alam', 'Persiaran Selangor, Shah Alam', 3.0833, 101.5333),
  ('40000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000002',
   'PetroMas Ipoh', 'Jalan Sultan Azlan Shah, Ipoh', 4.5975, 101.0901);

-- ─── Policies ─────────────────────────────────────────────────────────────────
INSERT INTO policies (id, fleet_company_id, name, allowed_fuel_types, daily_limit_myr, daily_limit_liters, monthly_limit_myr, allowed_hours_start, allowed_hours_end) VALUES
  ('50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
   'Standard Driver Policy', ARRAY['RON95','DIESEL']::fuel_type[], 200, 60, 4000, '06:00', '22:00'),
  ('50000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002',
   'Heavy Vehicle Policy', ARRAY['DIESEL','DIESEL_B10']::fuel_type[], 500, 200, 10000, '05:00', '23:00'),
  ('50000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000003',
   'Courier Standard', ARRAY['RON95']::fuel_type[], 150, 45, 3000, '07:00', '21:00');

-- ─── Drivers (20) ─────────────────────────────────────────────────────────────
INSERT INTO drivers (id, fleet_company_id, full_name, ic_number, phone, status, daily_limit_myr, daily_limit_liters, benchmark_score) VALUES
  -- KL Express (fleet 1) — 6 drivers
  ('60000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','Ahmad Faizal','850312-14-5012','0112345001','active',200,60,82),
  ('60000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001','Ravi Shankar','780901-10-4321','0112345002','active',200,60,74),
  ('60000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000001','Chong Kok Wei','900215-14-9876','0112345003','active',200,60,91),
  ('60000000-0000-0000-0000-000000000004','20000000-0000-0000-0000-000000000001','Noor Hidayah','951103-14-2345','0112345004','inactive',200,60,65),
  ('60000000-0000-0000-0000-000000000005','20000000-0000-0000-0000-000000000001','Suresh Kumar','820714-08-7654','0112345005','active',200,60,78),
  ('60000000-0000-0000-0000-000000000006','20000000-0000-0000-0000-000000000001','Tan Beng Huat','870429-14-3456','0112345006','active',200,60,88),
  -- MegaTrans (fleet 2) — 5 drivers
  ('60000000-0000-0000-0000-000000000007','20000000-0000-0000-0000-000000000002','Ismail Hashim','760601-05-1234','0112345007','active',500,200,70),
  ('60000000-0000-0000-0000-000000000008','20000000-0000-0000-0000-000000000002','Lee Chin Hong','830825-14-5678','0112345008','active',500,200,85),
  ('60000000-0000-0000-0000-000000000009','20000000-0000-0000-0000-000000000002','Rajendran Pillai','791212-10-8765','0112345009','active',500,200,62),
  ('60000000-0000-0000-0000-000000000010','20000000-0000-0000-0000-000000000002','Halim Ramli','880317-14-4321','0112345010','active',500,200,79),
  ('60000000-0000-0000-0000-000000000011','20000000-0000-0000-0000-000000000002','Wong Ah Kow','750609-14-9012','0112345011','suspended',500,200,45),
  -- Rapid Courier (fleet 3) — 5 drivers
  ('60000000-0000-0000-0000-000000000012','20000000-0000-0000-0000-000000000003','Muthu Krishnan','910423-10-3456','0112345012','active',150,45,88),
  ('60000000-0000-0000-0000-000000000013','20000000-0000-0000-0000-000000000003','Fazrul Nizam','940801-14-7890','0112345013','active',150,45,76),
  ('60000000-0000-0000-0000-000000000014','20000000-0000-0000-0000-000000000003','Loke Swee Lin','001012-14-2109','0112345014','active',150,45,93),
  ('60000000-0000-0000-0000-000000000015','20000000-0000-0000-0000-000000000003','Daud Jalaluddin','860530-08-5432','0112345015','active',150,45,71),
  ('60000000-0000-0000-0000-000000000016','20000000-0000-0000-0000-000000000003','Priya Devi','970218-14-6789','0112345016','inactive',150,45,60),
  -- Northern Freight (fleet 4) — 4 drivers
  ('60000000-0000-0000-0000-000000000017','20000000-0000-0000-0000-000000000004','Zulkifli Ahmad','810907-02-1234','0112345017','active',300,100,83),
  ('60000000-0000-0000-0000-000000000018','20000000-0000-0000-0000-000000000004','Gopal Naidu','730404-07-5678','0112345018','active',300,100,77),
  ('60000000-0000-0000-0000-000000000019','20000000-0000-0000-0000-000000000004','Chew Kim Fatt','680912-07-9012','0112345019','active',300,100,90),
  ('60000000-0000-0000-0000-000000000020','20000000-0000-0000-0000-000000000005','Hafiz Zainudin','920614-14-3456','0112345020','active',200,60,72);

-- ─── Vehicles (50) ────────────────────────────────────────────────────────────
-- KL Express: 15 vehicles
INSERT INTO vehicles (id, fleet_company_id, plate, make, model, year, fuel_type, status, odometer_km, fuel_level_pct, driver_id, last_lat, last_lng) VALUES
  ('70000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','WQA 1234','Toyota','Hilux',2022,'DIESEL','active',45231,72,'60000000-0000-0000-0000-000000000001',3.1390,101.6869),
  ('70000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001','WQA 2345','Toyota','Hilux',2021,'DIESEL','active',62100,45,'60000000-0000-0000-0000-000000000002',3.1073,101.6067),
  ('70000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000001','WQA 3456','Isuzu','D-Max',2023,'DIESEL','idle',28900,88,NULL,3.0833,101.5333),
  ('70000000-0000-0000-0000-000000000004','20000000-0000-0000-0000-000000000001','WQA 4567','Toyota','Hilux',2020,'DIESEL','maintenance',91200,30,NULL,NULL,NULL),
  ('70000000-0000-0000-0000-000000000005','20000000-0000-0000-0000-000000000001','WQA 5678','Nissan','Navara',2022,'DIESEL','active',33450,61,'60000000-0000-0000-0000-000000000003',3.1570,101.7120),
  ('70000000-0000-0000-0000-000000000006','20000000-0000-0000-0000-000000000001','WQA 6789','Nissan','Navara',2021,'DIESEL','active',58760,55,'60000000-0000-0000-0000-000000000005',3.0780,101.7260),
  ('70000000-0000-0000-0000-000000000007','20000000-0000-0000-0000-000000000001','WQA 7890','Ford','Ranger',2023,'DIESEL','idle',12300,95,NULL,3.1200,101.6500),
  ('70000000-0000-0000-0000-000000000008','20000000-0000-0000-0000-000000000001','WQA 8901','Ford','Ranger',2022,'DIESEL','active',44100,42,'60000000-0000-0000-0000-000000000006',3.1050,101.6800),
  ('70000000-0000-0000-0000-000000000009','20000000-0000-0000-0000-000000000001','WRB 1111','Toyota','Hiace',2021,'DIESEL','active',77300,38,NULL,3.1490,101.7010),
  ('70000000-0000-0000-0000-000000000010','20000000-0000-0000-0000-000000000001','WRB 2222','Toyota','Hiace',2022,'DIESEL','offline',55400,20,NULL,NULL,NULL),
  ('70000000-0000-0000-0000-000000000011','20000000-0000-0000-0000-000000000001','WRB 3333','Mitsubishi','Triton',2023,'DIESEL','active',18900,80,NULL,3.0950,101.6200),
  ('70000000-0000-0000-0000-000000000012','20000000-0000-0000-0000-000000000001','WRB 4444','Mitsubishi','Triton',2021,'DIESEL','idle',49800,65,NULL,3.1100,101.6400),
  ('70000000-0000-0000-0000-000000000013','20000000-0000-0000-0000-000000000001','WRC 1010','Isuzu','NLR',2022,'DIESEL','active',88100,33,NULL,3.1300,101.7000),
  ('70000000-0000-0000-0000-000000000014','20000000-0000-0000-0000-000000000001','WRC 2020','Isuzu','NLR',2020,'DIESEL','maintenance',112300,15,NULL,NULL,NULL),
  ('70000000-0000-0000-0000-000000000015','20000000-0000-0000-0000-000000000001','WRC 3030','Isuzu','NMR',2023,'DIESEL','active',21500,91,NULL,3.0900,101.6100);

-- MegaTrans: 15 vehicles
INSERT INTO vehicles (id, fleet_company_id, plate, make, model, year, fuel_type, status, odometer_km, fuel_level_pct, driver_id, last_lat, last_lng) VALUES
  ('70000000-0000-0000-0000-000000000016','20000000-0000-0000-0000-000000000002','VFA 1001','Hino','500 FC',2021,'DIESEL','active',198300,55,'60000000-0000-0000-0000-000000000007',3.1050,101.6700),
  ('70000000-0000-0000-0000-000000000017','20000000-0000-0000-0000-000000000002','VFA 1002','Hino','500 FC',2022,'DIESEL','active',145200,62,'60000000-0000-0000-0000-000000000008',3.0850,101.5900),
  ('70000000-0000-0000-0000-000000000018','20000000-0000-0000-0000-000000000002','VFA 1003','Hino','700 SS',2020,'DIESEL_B10','maintenance',301000,25,NULL,NULL,NULL),
  ('70000000-0000-0000-0000-000000000019','20000000-0000-0000-0000-000000000002','VFA 1004','Hino','700 SS',2023,'DIESEL_B10','active',89700,78,'60000000-0000-0000-0000-000000000009',3.1400,101.7300),
  ('70000000-0000-0000-0000-000000000020','20000000-0000-0000-0000-000000000002','VFA 1005','Volvo','FH16',2022,'DIESEL_B10','active',221500,45,'60000000-0000-0000-0000-000000000010',3.0700,101.5800),
  ('70000000-0000-0000-0000-000000000021','20000000-0000-0000-0000-000000000002','VFA 1006','Volvo','FH16',2021,'DIESEL_B10','idle',178900,88,NULL,3.1200,101.6300),
  ('70000000-0000-0000-0000-000000000022','20000000-0000-0000-0000-000000000002','VFA 1007','Scania','R580',2022,'DIESEL_B10','active',256700,41,NULL,3.0990,101.6500),
  ('70000000-0000-0000-0000-000000000023','20000000-0000-0000-0000-000000000002','VFA 1008','Scania','R580',2020,'DIESEL_B10','offline',342100,10,NULL,NULL,NULL),
  ('70000000-0000-0000-0000-000000000024','20000000-0000-0000-0000-000000000002','VFA 1009','MAN','TGX',2023,'DIESEL','active',67300,85,NULL,3.1550,101.7100),
  ('70000000-0000-0000-0000-000000000025','20000000-0000-0000-0000-000000000002','VFA 1010','MAN','TGX',2021,'DIESEL','active',188200,52,NULL,3.0820,101.5700),
  ('70000000-0000-0000-0000-000000000026','20000000-0000-0000-0000-000000000002','VFB 2001','Isuzu','FVZ',2022,'DIESEL','active',134500,67,NULL,3.1100,101.6900),
  ('70000000-0000-0000-0000-000000000027','20000000-0000-0000-0000-000000000002','VFB 2002','Isuzu','FVZ',2021,'DIESEL','maintenance',289400,18,NULL,NULL,NULL),
  ('70000000-0000-0000-0000-000000000028','20000000-0000-0000-0000-000000000002','VFB 2003','Mercedes','Actros',2022,'DIESEL','active',176800,59,NULL,3.0750,101.6000),
  ('70000000-0000-0000-0000-000000000029','20000000-0000-0000-0000-000000000002','VFB 2004','Mercedes','Actros',2023,'DIESEL','idle',42100,93,NULL,3.1350,101.7200),
  ('70000000-0000-0000-0000-000000000030','20000000-0000-0000-0000-000000000002','VFB 2005','DAF','XF',2022,'DIESEL_B10','active',209600,38,NULL,3.0880,101.6150);

-- Rapid Courier: 10 vehicles
INSERT INTO vehicles (id, fleet_company_id, plate, make, model, year, fuel_type, status, odometer_km, fuel_level_pct, driver_id, last_lat, last_lng) VALUES
  ('70000000-0000-0000-0000-000000000031','20000000-0000-0000-0000-000000000003','BNC 3001','Proton','Persona',2022,'RON95','active',44300,65,'60000000-0000-0000-0000-000000000012',3.1200,101.6600),
  ('70000000-0000-0000-0000-000000000032','20000000-0000-0000-0000-000000000003','BNC 3002','Proton','Persona',2021,'RON95','active',67800,48,'60000000-0000-0000-0000-000000000013',3.0950,101.6250),
  ('70000000-0000-0000-0000-000000000033','20000000-0000-0000-0000-000000000003','BNC 3003','Perodua','Bezza',2023,'RON95','idle',22100,82,NULL,3.1050,101.6450),
  ('70000000-0000-0000-0000-000000000034','20000000-0000-0000-0000-000000000003','BNC 3004','Perodua','Bezza',2022,'RON95','active',51200,55,'60000000-0000-0000-0000-000000000014',3.1300,101.7050),
  ('70000000-0000-0000-0000-000000000035','20000000-0000-0000-0000-000000000003','BNC 3005','Honda','City',2021,'RON95','maintenance',89900,30,NULL,NULL,NULL),
  ('70000000-0000-0000-0000-000000000036','20000000-0000-0000-0000-000000000003','BNC 3006','Honda','City',2023,'RON95','active',18700,91,'60000000-0000-0000-0000-000000000015',3.0870,101.5950),
  ('70000000-0000-0000-0000-000000000037','20000000-0000-0000-0000-000000000003','BNC 3007','Toyota','Vios',2022,'RON95','idle',39500,74,NULL,3.1150,101.6700),
  ('70000000-0000-0000-0000-000000000038','20000000-0000-0000-0000-000000000003','BNC 3008','Toyota','Vios',2021,'RON95','active',72400,42,NULL,3.1420,101.7180),
  ('70000000-0000-0000-0000-000000000039','20000000-0000-0000-0000-000000000003','BNC 3009','Proton','Saga',2022,'RON95','offline',56100,12,NULL,NULL,NULL),
  ('70000000-0000-0000-0000-000000000040','20000000-0000-0000-0000-000000000003','BNC 3010','Perodua','Myvi',2023,'RON95','active',15400,88,NULL,3.1000,101.6350);

-- Northern Freight + Green Mile: 10 vehicles
INSERT INTO vehicles (id, fleet_company_id, plate, make, model, year, fuel_type, status, odometer_km, fuel_level_pct, driver_id, last_lat, last_lng) VALUES
  ('70000000-0000-0000-0000-000000000041','20000000-0000-0000-0000-000000000004','PEA 4001','Hino','300',2022,'DIESEL','active',78900,58,'60000000-0000-0000-0000-000000000017',4.6000,101.0850),
  ('70000000-0000-0000-0000-000000000042','20000000-0000-0000-0000-000000000004','PEA 4002','Hino','300',2021,'DIESEL','active',112400,45,'60000000-0000-0000-0000-000000000018',4.6100,101.0950),
  ('70000000-0000-0000-0000-000000000043','20000000-0000-0000-0000-000000000004','PEA 4003','Isuzu','NKR',2023,'DIESEL','idle',34500,80,NULL,4.5850,101.0800),
  ('70000000-0000-0000-0000-000000000044','20000000-0000-0000-0000-000000000004','PEA 4004','Isuzu','NKR',2022,'DIESEL','active',89200,62,'60000000-0000-0000-0000-000000000019',4.6050,101.0900),
  ('70000000-0000-0000-0000-000000000045','20000000-0000-0000-0000-000000000004','PEA 4005','Mitsubishi','Canter',2021,'DIESEL','maintenance',156700,22,NULL,NULL,NULL),
  ('70000000-0000-0000-0000-000000000046','20000000-0000-0000-0000-000000000005','WDE 5001','Toyota','Hilux',2022,'DIESEL','active',55300,71,'60000000-0000-0000-0000-000000000020',3.1250,101.6550),
  ('70000000-0000-0000-0000-000000000047','20000000-0000-0000-0000-000000000005','WDE 5002','Toyota','Hilux',2021,'DIESEL','idle',77800,55,NULL,3.0980,101.6200),
  ('70000000-0000-0000-0000-000000000048','20000000-0000-0000-0000-000000000005','WDE 5003','Isuzu','D-Max',2023,'DIESEL','active',29100,84,NULL,3.1450,101.7100),
  ('70000000-0000-0000-0000-000000000049','20000000-0000-0000-0000-000000000005','WDE 5004','Nissan','Navara',2022,'DIESEL','active',41800,48,NULL,3.0790,101.6050),
  ('70000000-0000-0000-0000-000000000050','20000000-0000-0000-0000-000000000005','WDE 5005','Ford','Ranger',2021,'DIESEL','offline',98200,8,NULL,NULL,NULL);

-- ─── Wallet Accounts ──────────────────────────────────────────────────────────
INSERT INTO wallet_accounts (fleet_company_id, balance_myr, credit_limit_myr, low_balance_alert) VALUES
  ('20000000-0000-0000-0000-000000000001', 18450.00, 50000.00, 2000.00),
  ('20000000-0000-0000-0000-000000000002', 42300.00, 80000.00, 5000.00),
  ('20000000-0000-0000-0000-000000000003',  6750.00, 30000.00, 1000.00),
  ('20000000-0000-0000-0000-000000000004', 28900.00, 60000.00, 3000.00),
  ('20000000-0000-0000-0000-000000000005', 12100.00, 45000.00, 2000.00);

-- ─── Transactions (500) ───────────────────────────────────────────────────────
-- Generated via series — realistic MYR amounts and liters for diesel/RON95
INSERT INTO transactions (fleet_company_id, vehicle_id, driver_id, station_id, fuel_type, liters, unit_price_myr, total_myr, odometer_km, payment_method, status, subsidy_eligible, fueled_at)
SELECT
  v.fleet_company_id,
  v.id AS vehicle_id,
  COALESCE(v.driver_id,
    (SELECT d.id FROM drivers d WHERE d.fleet_company_id = v.fleet_company_id ORDER BY random() LIMIT 1)
  ),
  (ARRAY[
    '40000000-0000-0000-0000-000000000001'::uuid,
    '40000000-0000-0000-0000-000000000002'::uuid,
    '40000000-0000-0000-0000-000000000003'::uuid,
    '40000000-0000-0000-0000-000000000004'::uuid,
    '40000000-0000-0000-0000-000000000005'::uuid
  ])[floor(random()*5+1)::int],
  v.fuel_type,
  ROUND((20 + random() * 80)::numeric, 2),     -- 20–100 liters
  CASE v.fuel_type
    WHEN 'RON95'     THEN 2.05
    WHEN 'RON97'     THEN 3.47
    WHEN 'DIESEL'    THEN 2.15
    WHEN 'DIESEL_B10' THEN 2.10
    ELSE 2.05
  END,
  ROUND((
    CASE v.fuel_type
      WHEN 'RON95'     THEN 2.05
      WHEN 'RON97'     THEN 3.47
      WHEN 'DIESEL'    THEN 2.15
      WHEN 'DIESEL_B10' THEN 2.10
      ELSE 2.05
    END * (20 + random() * 80)
  )::numeric, 2),
  v.odometer_km - floor(random() * 2000)::int,
  (ARRAY['wallet','wallet','wallet','card','fpx']::payment_method[])[floor(random()*5+1)::int],
  (ARRAY['approved','approved','approved','approved','approved','approved','approved','approved','pending','flagged']::transaction_status[])[floor(random()*10+1)::int],
  CASE WHEN v.fuel_type IN ('RON95','DIESEL') THEN (random() > 0.3) ELSE false END,
  now() - (random() * interval '90 days')
FROM vehicles v
CROSS JOIN generate_series(1, 10)  -- 50 vehicles × 10 = 500 transactions
WHERE v.status != 'offline';

-- ─── Subsidy Claims (from eligible transactions) ──────────────────────────────
INSERT INTO subsidy_claims (fleet_company_id, vehicle_id, driver_id, transaction_id, fuel_type, liters_claimed, subsidy_rate_myr, amount_myr, status)
SELECT
  t.fleet_company_id,
  t.vehicle_id,
  t.driver_id,
  t.id,
  t.fuel_type,
  t.liters,
  CASE t.fuel_type WHEN 'RON95' THEN 0.30 ELSE 0.10 END,
  ROUND(t.liters * CASE t.fuel_type WHEN 'RON95' THEN 0.30 ELSE 0.10 END, 2),
  (ARRAY['claimed','claimed','pending','pending','rejected']::subsidy_status[])[floor(random()*5+1)::int]
FROM transactions t
WHERE t.subsidy_eligible = true
LIMIT 150;

-- ─── Benchmark Snapshots (last 12 months) ────────────────────────────────────
INSERT INTO benchmark_snapshots (fleet_company_id, snapshot_date, score, fuel_efficiency_score, compliance_score, idle_time_score, subsidy_capture_score, industry_avg_score, peer_percentile, ai_coaching_tip)
SELECT
  fc.id,
  (now() - (g * interval '30 days'))::date,
  (55 + random() * 40)::int,
  (50 + random() * 45)::int,
  (60 + random() * 35)::int,
  (45 + random() * 50)::int,
  (40 + random() * 55)::int,
  72,
  (30 + random() * 65)::int,
  CASE floor(random()*3)::int
    WHEN 0 THEN 'Consider scheduling refuels during off-peak hours to improve compliance score.'
    WHEN 1 THEN 'Your idle time is above fleet average — driver coaching could save 8–12% fuel monthly.'
    ELSE 'Subsidy capture rate is below potential. Ensure drivers use eligible stations.'
  END
FROM fleet_companies fc
CROSS JOIN generate_series(0, 11) AS g;

-- ─── Alerts ───────────────────────────────────────────────────────────────────
INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type) VALUES
  ('20000000-0000-0000-0000-000000000001','warning','wallet','Low Wallet Balance','Your wallet balance is below MYR 2,000. Please top up to avoid transaction declines.','wallet'),
  ('20000000-0000-0000-0000-000000000002','info','subsidy','Subsidy Claim Due','15 subsidy claims from last month are pending submission to KPDN.','subsidy'),
  ('20000000-0000-0000-0000-000000000003','critical','anomaly','Unusual Fueling Detected','Vehicle BNC 3002 fueled 98L — exceeds tank capacity. Please investigate.','transaction'),
  ('20000000-0000-0000-0000-000000000004','info','policy','Policy Expiry Reminder','Standard Driver Policy expires in 30 days. Review and renew.','policy'),
  ('20000000-0000-0000-0000-000000000001','warning','anomaly','Off-Hours Transaction','Vehicle WQA 2345 fueled at 02:34 AM, outside policy hours.','transaction');
