-- Migration: Malaysia-Wide Vehicle Spread
-- Adds 50 vehicles for KL Express (fleet 001) distributed across all of Malaysia.
-- ~50% (25 vehicles) have unacknowledged policy violation alerts.
-- Run: psql $DATABASE_URL -f db/migration_malaysia_vehicles.sql

BEGIN;

-- ─── 50 New Vehicles for KL Express ──────────────────────────────────────────
-- Grouped by geographic region

INSERT INTO vehicles (id, fleet_company_id, plate, make, model, year, fuel_type, status, odometer_km, fuel_level_pct, last_lat, last_lng) VALUES

-- Penang & Kedah & Perlis
('70000000-0000-0000-0000-000000000051','20000000-0000-0000-0000-000000000001','PNA 5101','Toyota','Hilux',2022,'DIESEL','active',41200,68,5.4141,100.3288),
('70000000-0000-0000-0000-000000000052','20000000-0000-0000-0000-000000000001','PNA 5102','Isuzu','D-Max',2021,'DIESEL','active',58300,55,5.4055,100.3450),
('70000000-0000-0000-0000-000000000053','20000000-0000-0000-0000-000000000001','PNA 5103','Nissan','Navara',2023,'DIESEL','idle',22900,82,5.3973,100.3601),
('70000000-0000-0000-0000-000000000054','20000000-0000-0000-0000-000000000001','KDH 6001','Toyota','Hilux',2022,'DIESEL','active',38100,71,5.6500,100.4928),
('70000000-0000-0000-0000-000000000055','20000000-0000-0000-0000-000000000001','KDH 6002','Ford','Ranger',2021,'DIESEL','active',64200,44,6.1248,100.3676),

-- Perak & Ipoh & PLUS Highway
('70000000-0000-0000-0000-000000000056','20000000-0000-0000-0000-000000000001','PRA 7001','Mitsubishi','Triton',2023,'DIESEL','active',29700,88,4.8500,100.7347),
('70000000-0000-0000-0000-000000000057','20000000-0000-0000-0000-000000000001','PRA 7002','Toyota','Hilux',2022,'DIESEL','active',47300,63,4.5975,101.0901),
('70000000-0000-0000-0000-000000000058','20000000-0000-0000-0000-000000000001','PRA 7003','Isuzu','NKR',2021,'DIESEL','idle',81500,38,4.6200,101.1150),
('70000000-0000-0000-0000-000000000059','20000000-0000-0000-0000-000000000001','PRA 7004','Ford','Ranger',2023,'DIESEL','active',18200,91,4.3500,101.0800),
('70000000-0000-0000-0000-000000000060','20000000-0000-0000-0000-000000000001','PRA 7005','Nissan','Navara',2020,'DIESEL','idle',96100,25,3.9667,101.0167),

-- Negeri Sembilan, Melaka & South
('70000000-0000-0000-0000-000000000061','20000000-0000-0000-0000-000000000001','NSB 8001','Toyota','Hilux',2022,'DIESEL','active',43800,74,2.7297,101.9381),
('70000000-0000-0000-0000-000000000062','20000000-0000-0000-0000-000000000001','NSB 8002','Isuzu','D-Max',2021,'DIESEL','idle',67200,49,2.5217,101.7953),
('70000000-0000-0000-0000-000000000063','20000000-0000-0000-0000-000000000001','MLK 9001','Ford','Ranger',2023,'DIESEL','active',24100,85,2.1896,102.2501),
('70000000-0000-0000-0000-000000000064','20000000-0000-0000-0000-000000000001','MLK 9002','Mitsubishi','Triton',2022,'DIESEL','active',51400,58,2.0442,102.5689),
('70000000-0000-0000-0000-000000000065','20000000-0000-0000-0000-000000000001','JHA 1001','Toyota','Hilux',2021,'DIESEL','maintenance',102300,12,1.8547,102.9325),

-- Johor
('70000000-0000-0000-0000-000000000066','20000000-0000-0000-0000-000000000001','JHA 1002','Isuzu','NLR',2022,'DIESEL','active',38900,77,2.0286,103.3186),
('70000000-0000-0000-0000-000000000067','20000000-0000-0000-0000-000000000001','JHA 1003','Hino','300',2023,'DIESEL','active',21700,89,1.4854,103.7618),
('70000000-0000-0000-0000-000000000068','20000000-0000-0000-0000-000000000001','JHA 1004','Toyota','Hilux',2022,'DIESEL','idle',55600,42,1.4927,103.7478),
('70000000-0000-0000-0000-000000000069','20000000-0000-0000-0000-000000000001','JHA 1005','Nissan','Navara',2021,'DIESEL','active',79300,34,1.4720,103.9004),
('70000000-0000-0000-0000-000000000070','20000000-0000-0000-0000-000000000001','JHA 1006','Ford','Ranger',2022,'DIESEL','active',33400,65,2.4338,103.8354),

-- Pahang & East Coast
('70000000-0000-0000-0000-000000000071','20000000-0000-0000-0000-000000000001','PHG 2001','Toyota','Hilux',2022,'DIESEL','active',46700,71,3.4581,102.4182),
('70000000-0000-0000-0000-000000000072','20000000-0000-0000-0000-000000000001','PHG 2002','Isuzu','D-Max',2023,'DIESEL','active',19300,93,3.8077,103.3260),
('70000000-0000-0000-0000-000000000073','20000000-0000-0000-0000-000000000001','PHG 2003','Mitsubishi','Triton',2021,'DIESEL','offline',88700,6,3.8850,103.4490),
('70000000-0000-0000-0000-000000000074','20000000-0000-0000-0000-000000000001','TRG 3001','Nissan','Navara',2022,'DIESEL','idle',72100,31,4.2356,103.4166),
('70000000-0000-0000-0000-000000000075','20000000-0000-0000-0000-000000000001','TRG 3002','Ford','Ranger',2023,'DIESEL','active',28600,84,4.7647,103.4218),

-- Terengganu & Kelantan
('70000000-0000-0000-0000-000000000076','20000000-0000-0000-0000-000000000001','TRG 3003','Toyota','Hilux',2022,'DIESEL','active',41900,67,5.3296,103.1370),
('70000000-0000-0000-0000-000000000077','20000000-0000-0000-0000-000000000001','KBH 4001','Isuzu','NKR',2021,'DIESEL','active',63400,45,6.1254,102.2381),
('70000000-0000-0000-0000-000000000078','20000000-0000-0000-0000-000000000001','PHG 2004','Toyota','Hilux',2023,'DIESEL','active',16800,95,4.5000,103.2000),
('70000000-0000-0000-0000-000000000079','20000000-0000-0000-0000-000000000001','PHG 2005','Ford','Ranger',2022,'DIESEL','idle',57900,39,3.5200,101.9067),
('70000000-0000-0000-0000-000000000080','20000000-0000-0000-0000-000000000001','PHG 2006','Nissan','Navara',2020,'DIESEL','maintenance',118600,18,3.7900,101.8567),

-- Sarawak
('70000000-0000-0000-0000-000000000081','20000000-0000-0000-0000-000000000001','SWK 5001','Toyota','Hilux',2022,'DIESEL','active',52100,61,1.5533,110.3592),
('70000000-0000-0000-0000-000000000082','20000000-0000-0000-0000-000000000001','SWK 5002','Isuzu','D-Max',2021,'DIESEL','active',74600,48,1.5657,110.3899),
('70000000-0000-0000-0000-000000000083','20000000-0000-0000-0000-000000000001','SWK 5003','Ford','Ranger',2023,'DIESEL','idle',31200,79,1.2379,111.4620),
('70000000-0000-0000-0000-000000000084','20000000-0000-0000-0000-000000000001','SWK 5004','Toyota','Hilux',2022,'DIESEL','active',48900,64,2.3000,111.8189),
('70000000-0000-0000-0000-000000000085','20000000-0000-0000-0000-000000000001','SWK 5005','Mitsubishi','Triton',2021,'DIESEL','active',87200,33,3.1736,113.0328),

-- Miri & Limbang (Sarawak)
('70000000-0000-0000-0000-000000000086','20000000-0000-0000-0000-000000000001','SWK 5006','Isuzu','NLR',2022,'DIESEL','active',39700,72,4.3995,113.9914),
('70000000-0000-0000-0000-000000000087','20000000-0000-0000-0000-000000000001','SWK 5007','Toyota','Hilux',2023,'DIESEL','idle',22400,87,4.3798,113.9808),
('70000000-0000-0000-0000-000000000088','20000000-0000-0000-0000-000000000001','SWK 5008','Ford','Ranger',2021,'DIESEL','active',61800,41,4.7407,114.7954),
('70000000-0000-0000-0000-000000000089','20000000-0000-0000-0000-000000000001','SWK 5009','Nissan','Navara',2022,'DIESEL','offline',95300,9,3.9800,113.5900),

-- Sabah
('70000000-0000-0000-0000-000000000090','20000000-0000-0000-0000-000000000001','SBH 6001','Toyota','Hilux',2022,'DIESEL','active',44500,69,5.9804,116.0735),
('70000000-0000-0000-0000-000000000091','20000000-0000-0000-0000-000000000001','SBH 6002','Isuzu','D-Max',2023,'DIESEL','idle',27100,82,5.9695,116.0603),
('70000000-0000-0000-0000-000000000092','20000000-0000-0000-0000-000000000001','SBH 6003','Ford','Ranger',2021,'DIESEL','active',71200,44,5.8402,118.1179),
('70000000-0000-0000-0000-000000000093','20000000-0000-0000-0000-000000000001','SBH 6004','Mitsubishi','Triton',2022,'DIESEL','active',38600,76,4.2485,117.8915),
('70000000-0000-0000-0000-000000000094','20000000-0000-0000-0000-000000000001','SBH 6005','Toyota','Hilux',2020,'DIESEL','maintenance',104700,16,5.0262,118.3306),

-- Greater KL — Shah Alam, Port Klang, Sepang, Cyberjaya
('70000000-0000-0000-0000-000000000095','20000000-0000-0000-0000-000000000001','BEL 1101','Toyota','Hilux',2023,'DIESEL','active',19800,90,3.0724,101.5326),
('70000000-0000-0000-0000-000000000096','20000000-0000-0000-0000-000000000001','BEL 1102','Isuzu','NKR',2022,'DIESEL','active',36400,65,3.0456,101.4495),
('70000000-0000-0000-0000-000000000097','20000000-0000-0000-0000-000000000001','BEL 1103','Nissan','Navara',2021,'DIESEL','active',54800,52,3.0000,101.3900),
('70000000-0000-0000-0000-000000000098','20000000-0000-0000-0000-000000000001','BEL 1104','Ford','Ranger',2022,'DIESEL','idle',69200,38,2.7400,101.7150),
('70000000-0000-0000-0000-000000000099','20000000-0000-0000-0000-000000000001','WDT 2201','Toyota','Hilux',2023,'DIESEL','active',23100,88,2.9216,101.6520),
('70000000-0000-0000-0000-000000000100','20000000-0000-0000-0000-000000000001','WDT 2202','Isuzu','D-Max',2022,'DIESEL','offline',87600,7,3.3208,101.5725);

-- ─── Violation Alerts (25 vehicles ≈ 50%) ────────────────────────────────────

INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
VALUES
-- Vehicle 51 (Penang) — 2 violations
('20000000-0000-0000-0000-000000000001','critical','policy','Off-Hours Fueling — Penang','Vehicle fueled at 23:41 in Penang without night-shift pre-authorisation.','vehicle','70000000-0000-0000-0000-000000000051',false,'Late-night fill outside approved window at Penang station. No active shift log for this driver.',NOW()-INTERVAL'1 day'),
('20000000-0000-0000-0000-000000000001','warning','policy','Disallowed Fuel Type — Penang','RON97 dispensed at Penang highway station; policy restricts to Diesel only.','vehicle','70000000-0000-0000-0000-000000000051',false,'Premium fuel used without exemption. Adds cost differential.',NOW()-INTERVAL'2 days'),

-- Vehicle 53 (Butterworth) — 1 violation
('20000000-0000-0000-0000-000000000001','warning','policy','Daily Liter Limit — Butterworth','120L dispensed vs 100L/day cap for this vehicle class.','vehicle','70000000-0000-0000-0000-000000000053',false,'Single-session fill exceeded the daily volume cap. Verify route distance.',NOW()-INTERVAL'18 hours'),

-- Vehicle 55 (Alor Setar) — 2 violations
('20000000-0000-0000-0000-000000000001','critical','policy','Geofence Breach — Alor Setar','Vehicle fueled 140 km north of approved zone boundary.','vehicle','70000000-0000-0000-0000-000000000055',false,'Alor Setar is outside the approved operating corridor. No delivery manifest found for this route.',NOW()-INTERVAL'2 days'),
('20000000-0000-0000-0000-000000000001','warning','policy','Disallowed Fuel Type — Kedah','Diesel B10 used at Kedah station; policy allows standard Diesel only.','vehicle','70000000-0000-0000-0000-000000000055',false,'B10 blend not covered under KPDN subsidy agreement for this fleet.',NOW()-INTERVAL'3 days'),

-- Vehicle 57 (Ipoh) — 3 violations
('20000000-0000-0000-0000-000000000001','critical','policy','Off-Hours Fueling — Ipoh','Vehicle fueled at 02:30 in Ipoh. No pre-authorisation on record.','vehicle','70000000-0000-0000-0000-000000000057',false,'Deep-night fueling with no shift justification. High-risk window for card misuse.',NOW()-INTERVAL'1 day'),
('20000000-0000-0000-0000-000000000001','warning','policy','Daily Cap Exceeded — Ipoh','135L dispensed vs 100L/day cap. Excess: 35L.','vehicle','70000000-0000-0000-0000-000000000057',false,'Volume overage may indicate filling an auxiliary container.',NOW()-INTERVAL'3 days'),
('20000000-0000-0000-0000-000000000001','critical','policy','Geofence — Ipoh (Repeat)','Second geofence alert this month for vehicle operating in Perak.','vehicle','70000000-0000-0000-0000-000000000057',false,'Pattern of out-of-zone fueling detected. Escalate to fleet manager.',NOW()-INTERVAL'6 days'),

-- Vehicle 59 (PLUS Highway Gopeng) — 4 violations
('20000000-0000-0000-0000-000000000001','critical','policy','Off-Hours Fueling — PLUS Hwy','Fueled at Gopeng R&R at 01:15 without night-shift authorisation.','vehicle','70000000-0000-0000-0000-000000000059',false,'Midnight highway fueling with no active shift record.',NOW()-INTERVAL'12 hours'),
('20000000-0000-0000-0000-000000000001','critical','policy','Daily Liter Cap Breach — Hwy','180L dispensed in a single stop; cap is 150L for this vehicle.','vehicle','70000000-0000-0000-0000-000000000059',false,'Single stop overfill; tank capacity spec should be verified.',NOW()-INTERVAL'2 days'),
('20000000-0000-0000-0000-000000000001','warning','policy','Rapid Back-to-Back Fills','Two fills 45 min apart at Gopeng R&R. Combined 155L.','vehicle','70000000-0000-0000-0000-000000000059',false,'Sequential fills may indicate auxiliary container top-up.',NOW()-INTERVAL'4 days'),
('20000000-0000-0000-0000-000000000001','warning','policy','Monthly Budget Warning — Hwy','Vehicle at 92% of monthly RM 2,200 budget with 8 days remaining.','vehicle','70000000-0000-0000-0000-000000000059',false,'Projected to exceed monthly budget by RM 300 at current pace.',NOW()-INTERVAL'1 day'),

-- Vehicle 61 (Seremban) — 2 violations
('20000000-0000-0000-0000-000000000001','warning','policy','Disallowed Fuel — Seremban','RON95 dispensed for a Diesel-only vehicle at Seremban station.','vehicle','70000000-0000-0000-0000-000000000061',false,'Wrong fuel grade selected. May indicate pump lane confusion or intentional misuse.',NOW()-INTERVAL'2 days'),
('20000000-0000-0000-0000-000000000001','warning','policy','Daily Limit — Seremban','108L vs 100L cap. Second occurrence this month.','vehicle','70000000-0000-0000-0000-000000000061',false,'Repeat daily volume breach. Consider lowering card limit at gateway.',NOW()-INTERVAL'5 days'),

-- Vehicle 63 (Melaka) — 1 violation
('20000000-0000-0000-0000-000000000001','critical','policy','Geofence — Melaka','Vehicle fueled in Melaka — 220 km outside approved Klang Valley zone.','vehicle','70000000-0000-0000-0000-000000000063',false,'No active delivery order covers Melaka this period. Verify driver trip log.',NOW()-INTERVAL'3 days'),

-- Vehicle 65 (Batu Pahat) — 3 violations
('20000000-0000-0000-0000-000000000001','critical','policy','Off-Hours — Batu Pahat (×3)','Third off-hours fueling this month by same vehicle in Johor.','vehicle','70000000-0000-0000-0000-000000000065',false,'Recurring pattern suggests systematic misuse. HR and fleet manager escalation recommended.',NOW()-INTERVAL'6 hours'),
('20000000-0000-0000-0000-000000000001','critical','policy','Geofence — Batu Pahat','Fueling in Johor south zone; fleet approved corridor ends at NS border.','vehicle','70000000-0000-0000-0000-000000000065',false,'Operating 300km outside approved zone. Review route assignment.',NOW()-INTERVAL'4 days'),
('20000000-0000-0000-0000-000000000001','warning','policy','Monthly Budget Overrun — Batu Pahat','Fuel spend exceeded RM 1,800/month limit by RM 210.','vehicle','70000000-0000-0000-0000-000000000065',false,'Monthly cap breached. Recommend restricting further fills for rest of period.',NOW()-INTERVAL'2 days'),

-- Vehicle 67 (JB City) — 2 violations
('20000000-0000-0000-0000-000000000001','critical','policy','Dual-Fill Detected — JB','Same fleet card used at two JB pumps within 6 minutes.','vehicle','70000000-0000-0000-0000-000000000067',false,'Physical impossibility; card duplication suspected. Immediate card suspension recommended.',NOW()-INTERVAL'18 hours'),
('20000000-0000-0000-0000-000000000001','warning','policy','Daily Cap — JB','148L dispensed vs 120L cap across two transactions.','vehicle','70000000-0000-0000-0000-000000000067',false,'Two fills on same day pushed volume over daily cap.',NOW()-INTERVAL'3 days'),

-- Vehicle 69 (Johor Port) — 1 violation
('20000000-0000-0000-0000-000000000001','warning','policy','Disallowed Fuel — Johor Port','Diesel B10 used at Pasir Gudang port station; policy restricts to standard Diesel.','vehicle','70000000-0000-0000-0000-000000000069',false,'B10 blend not covered under KPDN subsidy claim for this fleet.',NOW()-INTERVAL'4 days'),

-- Vehicle 71 (Temerloh) — 2 violations
('20000000-0000-0000-0000-000000000001','critical','policy','Off-Hours — Temerloh','Fueled at 03:15 in Temerloh. No night-shift log.','vehicle','70000000-0000-0000-0000-000000000071',false,'Early morning fill without operational justification on the East Coast corridor.',NOW()-INTERVAL'1 day'),
('20000000-0000-0000-0000-000000000001','warning','policy','Daily Limit — Temerloh','115L vs 100L cap.','vehicle','70000000-0000-0000-0000-000000000071',false,'Daily volume cap exceeded. Review route distance vs expected consumption.',NOW()-INTERVAL'5 days'),

-- Vehicle 74 (Kemaman) — 3 violations
('20000000-0000-0000-0000-000000000001','critical','policy','Geofence — Kemaman (×2)','Second geofence breach in Terengganu this month.','vehicle','70000000-0000-0000-0000-000000000074',false,'Terengganu is 300km outside the approved operating corridor.',NOW()-INTERVAL'2 days'),
('20000000-0000-0000-0000-000000000001','critical','policy','Off-Hours — Kemaman','Fueled at 00:48 in Kemaman without pre-authorisation.','vehicle','70000000-0000-0000-0000-000000000074',false,'Midnight fueling far outside approved zone is high-risk.',NOW()-INTERVAL'4 days'),
('20000000-0000-0000-0000-000000000001','warning','policy','Disallowed Fuel — East Coast','RON97 used at Kemaman station; policy restricts to Diesel.','vehicle','70000000-0000-0000-0000-000000000074',false,'Wrong fuel type at remote East Coast station. Review driver briefing.',NOW()-INTERVAL'6 days'),

-- Vehicle 76 (Kuala Terengganu) — 1 violation
('20000000-0000-0000-0000-000000000001','warning','policy','Off-Hours — Kuala Terengganu','Fueled at 22:55 — 55 min past the 22:00 cut-off.','vehicle','70000000-0000-0000-0000-000000000076',false,'Minor window breach. No pre-authorisation filed.',NOW()-INTERVAL'2 days'),

-- Vehicle 78 (East Coast Expressway) — 2 violations
('20000000-0000-0000-0000-000000000001','warning','policy','Daily Cap — E.C. Expressway','122L dispensed at highway rest area vs 100L cap.','vehicle','70000000-0000-0000-0000-000000000078',false,'Highway top-up pushed vehicle over daily cap.',NOW()-INTERVAL'1 day'),
('20000000-0000-0000-0000-000000000001','critical','policy','Geofence — East Coast Hwy','Vehicle fueled on East Coast Expressway; approved zone is Klang Valley only.','vehicle','70000000-0000-0000-0000-000000000078',false,'No approved route covers East Coast Expressway for this fleet this period.',NOW()-INTERVAL'3 days'),

-- Vehicle 80 (Raub) — 1 violation
('20000000-0000-0000-0000-000000000001','warning','policy','Disallowed Fuel — Raub','Diesel B10 dispensed in Pahang interior; standard Diesel only policy.','vehicle','70000000-0000-0000-0000-000000000080',false,'B10 blend affects subsidy claim eligibility.',NOW()-INTERVAL'5 days'),

-- Vehicle 82 (Kuching Port) — 2 violations
('20000000-0000-0000-0000-000000000001','critical','policy','Off-Hours — Kuching Port','Fueled at 01:30 at Kuching port station. No shift log.','vehicle','70000000-0000-0000-0000-000000000082',false,'Deep-night fueling in Sarawak without shift justification.',NOW()-INTERVAL'1 day'),
('20000000-0000-0000-0000-000000000001','warning','policy','Daily Limit — Kuching Port','130L vs 100L cap at Kuching port.','vehicle','70000000-0000-0000-0000-000000000082',false,'Volume cap exceeded at port station.',NOW()-INTERVAL'3 days'),

-- Vehicle 84 (Sibu) — 3 violations
('20000000-0000-0000-0000-000000000001','critical','policy','Geofence — Sibu (×2)','Second geofence alert for vehicle operating in Sibu interior.','vehicle','70000000-0000-0000-0000-000000000084',false,'Sibu is 500km from nearest approved zone. Escalate immediately.',NOW()-INTERVAL'2 days'),
('20000000-0000-0000-0000-000000000001','critical','policy','Geofence — Sibu (Repeat)','Third geofence alert this month for Sarawak interior route.','vehicle','70000000-0000-0000-0000-000000000084',false,'Systematic out-of-zone pattern. Review route assignment and card limits.',NOW()-INTERVAL'5 days'),
('20000000-0000-0000-0000-000000000001','warning','policy','Disallowed Fuel — Sibu','RON97 used at Sibu station; Diesel only policy.','vehicle','70000000-0000-0000-0000-000000000084',false,'Fuel type mismatch at Sarawak interior station.',NOW()-INTERVAL'7 days'),

-- Vehicle 86 (Miri) — 2 violations
('20000000-0000-0000-0000-000000000001','warning','policy','Daily Cap — Miri','118L dispensed vs 100L daily limit.','vehicle','70000000-0000-0000-0000-000000000086',false,'Miri long-haul route may justify cap adjustment. Pending review.',NOW()-INTERVAL'2 days'),
('20000000-0000-0000-0000-000000000001','critical','policy','Off-Hours — Miri','Fueled at 23:50 at Miri station. No night shift documented.','vehicle','70000000-0000-0000-0000-000000000086',false,'10-minute past midnight fill with no justification on file.',NOW()-INTERVAL'4 days'),

-- Vehicle 88 (Limbang) — 1 violation
('20000000-0000-0000-0000-000000000001','critical','policy','Geofence — Limbang','Vehicle fueled in Limbang; operating zone does not include northern Sarawak border.','vehicle','70000000-0000-0000-0000-000000000088',false,'Fueling near Brunei border zone. Verify vehicle assignment and driver identity.',NOW()-INTERVAL'3 days'),

-- Vehicle 90 (KK Port) — 2 violations
('20000000-0000-0000-0000-000000000001','critical','policy','Off-Hours — Kota Kinabalu','Fueled at 02:20 at KK port station.','vehicle','70000000-0000-0000-0000-000000000090',false,'Midnight fill at port with no active shift record.',NOW()-INTERVAL'1 day'),
('20000000-0000-0000-0000-000000000001','warning','policy','Daily Cap — KK Port','125L vs 100L cap at Sabah port.','vehicle','70000000-0000-0000-0000-000000000090',false,'Port vehicle exceeded daily volume cap.',NOW()-INTERVAL'3 days'),

-- Vehicle 92 (Tawau) — 1 violation
('20000000-0000-0000-0000-000000000001','warning','policy','Disallowed Fuel — Tawau','Diesel B10 used at Tawau station; standard Diesel only policy.','vehicle','70000000-0000-0000-0000-000000000092',false,'B10 blend not covered under subsidy claim.',NOW()-INTERVAL'6 days'),

-- Vehicle 95 (Shah Alam) — 3 violations
('20000000-0000-0000-0000-000000000001','critical','policy','Dual-Fill — Shah Alam','Fleet card used at two Shah Alam pumps within 5 minutes.','vehicle','70000000-0000-0000-0000-000000000095',false,'Card cloning suspected. Suspend card and investigate.',NOW()-INTERVAL'6 hours'),
('20000000-0000-0000-0000-000000000001','critical','policy','Off-Hours — Shah Alam','Fueled at 23:20 in Shah Alam. Minor window breach.','vehicle','70000000-0000-0000-0000-000000000095',false,'No pre-authorisation filed for late fill.',NOW()-INTERVAL'2 days'),
('20000000-0000-0000-0000-000000000001','warning','policy','Monthly Budget Warning — Shah Alam','At 94% of monthly RM 2,000 budget with 10 days remaining.','vehicle','70000000-0000-0000-0000-000000000095',false,'Projected RM 400 overrun by month end.',NOW()-INTERVAL'1 day'),

-- Vehicle 97 (Port Klang) — 2 violations
('20000000-0000-0000-0000-000000000001','critical','policy','Geofence — Port Klang (R&R)','Fueled at non-approved station near Port Klang.','vehicle','70000000-0000-0000-0000-000000000097',false,'Station not in approved Caltex network list. Subsidy claim will be rejected.',NOW()-INTERVAL'3 days'),
('20000000-0000-0000-0000-000000000001','warning','policy','Off-Hours — Port Klang','Fueled at 22:30 at Port Klang. 30 min past cut-off.','vehicle','70000000-0000-0000-0000-000000000097',false,'Minor breach; port operations often run late. Awaiting driver explanation.',NOW()-INTERVAL'5 days'),

-- Vehicle 99 (Cyberjaya) — 1 violation
('20000000-0000-0000-0000-000000000001','warning','policy','Daily Limit — Cyberjaya','105L dispensed vs 100L cap for light vehicle.','vehicle','70000000-0000-0000-0000-000000000099',false,'Minor overage. Review if route justifies cap adjustment.',NOW()-INTERVAL'4 days');

COMMIT;
