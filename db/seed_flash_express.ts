#!/usr/bin/env npx tsx
/**
 * Flash Express Co., Ltd. (แฟลช เอ็กซ์เพรส จำกัด) — Thai demo fleet seed
 * 3 fuel cos · 55 stations · 50 drivers · 80 vehicles · Feb–Apr 2026 · THB
 *
 * Run:  DATABASE_URL=postgresql://... npx tsx fleet-dashboard/db/seed_flash_express.ts
 * Safe: entity rows use ON CONFLICT DO NOTHING; dynamic data is deleted then re-inserted.
 */

import { Pool, PoolClient } from 'pg';

const connStr = process.env.DATABASE_URL ?? 'postgresql://siewloongchan@localhost:5432/dae_fleet';
const pool = new Pool({
  connectionString: connStr,
  ssl: connStr.includes('localhost') ? false : { rejectUnauthorized: false },
});

// ─── UUID factories ────────────────────────────────────────────────────────────
const p   = (n: number) => String(n).padStart(12, '0');
const CO  = (n: number) => `10000000-0000-0000-0000-${p(n)}`;
const FL  = (n: number) => `20000000-0000-0000-0000-${p(n)}`;
const USR = (n: number) => `30000000-0000-0000-0000-${p(n)}`;
const ST  = (n: number) => `40000000-0000-0000-0000-${p(n)}`;
const DR  = (n: number) => `60000000-0000-0000-0000-${p(n)}`;
const VH  = (n: number) => `70000000-0000-0000-0000-${p(n)}`;

// ─── Fixed IDs ────────────────────────────────────────────────────────────────
const PTT_CO      = CO(5);
const BANGCHAK_CO = CO(6);
const CALTEX_CO   = CO(7);
const FLASH_FLEET = FL(7);
const FLASH_ADMIN = USR(8);
const FLASH_MGR   = USR(9);
const FLASH_DRV   = USR(10);
const FLASH_POL   = '50000000-0000-0000-0000-000000000004';

// bcrypt 'Password123!' — same hash used across all seed users
const PASS = '$2b$12$cnJRlKh4fzyp.is9KLSHK.hjGvUp4HhWYvQsS1V9Nrw6UqS1tcktW';

// ─── Fuel companies ────────────────────────────────────────────────────────────
const fuelCos = [
  {
    id: PTT_CO, name: 'PTT Public Company Limited',
    reg: '0107544000108', email: 'fleetsales@pttplc.com',
    branding: { primaryColor: '#003087', accentColor: '#FFD700', bgColor: '#0A0F1E',
                logoUrl: '/logos/ptt_logo.png', fontFamily: 'Inter', companyName: 'PTT' },
  },
  {
    id: BANGCHAK_CO, name: 'Bangchak Corporation PCL',
    reg: '0107537001754', email: 'fleet@bangchak.co.th',
    branding: { primaryColor: '#006400', accentColor: '#FFD700', bgColor: '#0A0F1E',
                logoUrl: '/logos/bangchak_logo.svg', fontFamily: 'Inter', companyName: 'Bangchak' },
  },
  {
    id: CALTEX_CO, name: 'Star Petroleum Refining PCL (Caltex)',
    reg: '0107536000791', email: 'fleet@caltex.co.th',
    branding: { primaryColor: '#E31E24', accentColor: '#F5A623', bgColor: '#0A0F1E',
                logoUrl: '/logos/caltex_logo.png', fontFamily: 'Inter', companyName: 'Caltex' },
  },
];

// ─── Stations: PTT 41–70 (30), Bangchak 71–85 (15), Caltex 86–95 (10) ────────
// [id, company_id, name, address, lat, lng]
type StRow = [string, string, string, string, number, number];
const stations: StRow[] = [
  // PTT — Bangkok metro (10)
  [ST(41), PTT_CO, 'PTT สถานี รัชดาภิเษก',         'ถนนรัชดาภิเษก เขตดินแดง กรุงเทพมหานคร',              13.7643, 100.5754],
  [ST(42), PTT_CO, 'PTT สถานี แจ้งวัฒนะ',           'ถนนแจ้งวัฒนะ เขตหลักสี่ กรุงเทพมหานคร',              13.8841, 100.5553],
  [ST(43), PTT_CO, 'PTT สถานี บางนา กม.3',           'ถนนบางนา-ตราด กม.3 เขตบางนา กรุงเทพมหานคร',         13.6705, 100.6128],
  [ST(44), PTT_CO, 'PTT สถานี ลาดกระบัง',            'ถนนลาดกระบัง เขตลาดกระบัง กรุงเทพมหานคร',            13.7247, 100.7778],
  [ST(45), PTT_CO, 'PTT สถานี สุวรรณภูมิ',           'ถนนลาดกระบัง ใกล้สนามบินสุวรรณภูมิ กรุงเทพฯ',        13.6903, 100.7502],
  [ST(46), PTT_CO, 'PTT สถานี วิภาวดีรังสิต',        'ถนนวิภาวดีรังสิต เขตดอนเมือง กรุงเทพมหานคร',         13.8147, 100.5595],
  [ST(47), PTT_CO, 'PTT สถานี สุขุมวิท 71',          'ถนนสุขุมวิท เขตวัฒนา กรุงเทพมหานคร',                 13.7248, 100.5858],
  [ST(48), PTT_CO, 'PTT สถานี เพชรบุรีตัดใหม่',     'ถนนเพชรบุรีตัดใหม่ เขตห้วยขวาง กรุงเทพมหานคร',       13.7463, 100.5406],
  [ST(49), PTT_CO, 'PTT สถานี มีนบุรี',              'ถนนรามคำแหง เขตมีนบุรี กรุงเทพมหานคร',               13.8023, 100.7482],
  [ST(50), PTT_CO, 'PTT สถานี บางพลี',               'ถนนบางนา-ตราด กม.20 บางพลี สมุทรปราการ',             13.5943, 100.7062],
  // PTT — Laem Chabang / Chonburi (4)
  [ST(51), PTT_CO, 'PTT สถานี แหลมฉบัง',            'ถนนสุขุมวิท แหลมฉบัง ชลบุรี',                        13.0789, 100.8839],
  [ST(52), PTT_CO, 'PTT สถานี ศรีราชา',             'ถนนสุขุมวิท เมืองศรีราชา ชลบุรี',                     13.1704, 100.9310],
  [ST(53), PTT_CO, 'PTT สถานี ชลบุรี',              'ถนนสุขุมวิท เมืองชลบุรี ชลบุรี',                      13.3598, 100.9840],
  [ST(54), PTT_CO, 'PTT สถานี บ้านบึง',             'ถนนมิตรภาพ อ.บ้านบึง ชลบุรี',                         13.2516, 101.1046],
  // PTT — Map Ta Phut / Rayong (3)
  [ST(55), PTT_CO, 'PTT สถานี มาบตาพุด',            'ถนนสุขุมวิท มาบตาพุด ระยอง',                          12.6878, 101.1499],
  [ST(56), PTT_CO, 'PTT สถานี ระยอง',               'ถนนสุขุมวิท เมืองระยอง ระยอง',                        12.6707, 101.2838],
  [ST(57), PTT_CO, 'PTT สถานี บ้านฉาง',             'ถนนสุขุมวิท อ.บ้านฉาง ระยอง',                         12.7224, 101.0628],
  // PTT — Hat Yai / Sadao (4)
  [ST(58), PTT_CO, 'PTT สถานี หาดใหญ่',             'ถนนกาญจนวณิชย์ อ.หาดใหญ่ สงขลา',                     7.0088,  100.4726],
  [ST(59), PTT_CO, 'PTT สถานี หาดใหญ่ ใต้',         'ถนนเพชรเกษม อ.หาดใหญ่ สงขลา',                        6.9883,  100.4549],
  [ST(60), PTT_CO, 'PTT สถานี สะเดา',               'ถนนกาญจนวณิชย์ อ.สะเดา สงขลา',                       6.6389,  100.4236],
  [ST(61), PTT_CO, 'PTT สถานี ด่านนอก สะเดา',       'ถนนกาญจนวณิชย์ อ.สะเดา สงขลา',                       6.7092,  100.4531],
  // PTT — Chiang Rai / Mae Sai (3)
  [ST(62), PTT_CO, 'PTT สถานี เชียงราย',            'ถนนพหลโยธิน เมืองเชียงราย เชียงราย',                  19.9075, 99.8293],
  [ST(63), PTT_CO, 'PTT สถานี แม่สาย',              'ถนนพหลโยธิน อ.แม่สาย เชียงราย',                       20.4341, 99.8831],
  [ST(64), PTT_CO, 'PTT สถานี เชียงแสน',            'ถนนพหลโยธิน อ.เชียงแสน เชียงราย',                     20.2670, 100.0825],
  // PTT — Nong Khai / Bung Kan (2)
  [ST(65), PTT_CO, 'PTT สถานี หนองคาย',             'ถนนมิตรภาพ เมืองหนองคาย หนองคาย',                     17.8772, 102.7443],
  [ST(66), PTT_CO, 'PTT สถานี บึงกาฬ',              'ถนนสายบึงกาฬ เมืองบึงกาฬ บึงกาฬ',                     18.3592, 103.6447],
  // PTT — Aranyaprathet / Sa Kaeo (2)
  [ST(67), PTT_CO, 'PTT สถานี อรัญประเทศ',          'ถนนสุวรรณศร อ.อรัญประเทศ สระแก้ว',                    13.6965, 102.5013],
  [ST(68), PTT_CO, 'PTT สถานี สระแก้ว',             'ถนนสุวรรณศร เมืองสระแก้ว สระแก้ว',                    13.8228, 102.0645],
  // PTT — Mae Sot / Tak (2)
  [ST(69), PTT_CO, 'PTT สถานี แม่สอด',              'ถนนเอเชีย อ.แม่สอด ตาก',                              16.7152, 98.5742],
  [ST(70), PTT_CO, 'PTT สถานี ตาก',                 'ถนนพหลโยธิน เมืองตาก ตาก',                            16.8703, 99.1317],

  // Bangchak — Bangkok (6)
  [ST(71), BANGCHAK_CO, 'Bangchak สุขุมวิท 62',          'ถนนสุขุมวิท เขตพระโขนง กรุงเทพมหานคร',           13.7063, 100.5725],
  [ST(72), BANGCHAK_CO, 'Bangchak ลาดพร้าว',             'ถนนลาดพร้าว เขตลาดพร้าว กรุงเทพมหานคร',          13.8054, 100.5735],
  [ST(73), BANGCHAK_CO, 'Bangchak ศรีนครินทร์',          'ถนนศรีนครินทร์ เขตสวนหลวง กรุงเทพมหานคร',        13.6984, 100.6448],
  [ST(74), BANGCHAK_CO, 'Bangchak พระราม 4',             'ถนนพระราม 4 เขตคลองเตย กรุงเทพมหานคร',            13.7281, 100.5385],
  [ST(75), BANGCHAK_CO, 'Bangchak อ่อนนุช',              'ถนนสุขุมวิท เขตประเวศ กรุงเทพมหานคร',             13.7024, 100.6023],
  [ST(76), BANGCHAK_CO, 'Bangchak มีนบุรี',              'ถนนรามคำแหง เขตมีนบุรี กรุงเทพมหานคร',            13.8012, 100.7463],
  // Bangchak — Chonburi (2)
  [ST(77), BANGCHAK_CO, 'Bangchak พัทยา',                'ถนนสุขุมวิท อ.บางละมุง ชลบุรี',                   12.9284, 100.8815],
  [ST(78), BANGCHAK_CO, 'Bangchak ชลบุรี',               'ถนนสุขุมวิท เมืองชลบุรี ชลบุรี',                  13.3603, 100.9782],
  // Bangchak — Hat Yai / Songkhla (2)
  [ST(79), BANGCHAK_CO, 'Bangchak หาดใหญ่',              'ถนนกาญจนวณิชย์ อ.หาดใหญ่ สงขลา',                 7.0003,  100.4752],
  [ST(80), BANGCHAK_CO, 'Bangchak สงขลา',                'ถนนกาญจนวณิชย์ เมืองสงขลา สงขลา',                7.1992,  100.5953],
  // Bangchak — Chiang Mai (2)
  [ST(81), BANGCHAK_CO, 'Bangchak เชียงใหม่ ซูเปอร์ไฮเวย์', 'ถนนซูเปอร์ไฮเวย์ เมืองเชียงใหม่ เชียงใหม่',  18.7934, 98.9816],
  [ST(82), BANGCHAK_CO, 'Bangchak เชียงใหม่ หางดง',      'ถนนเชียงใหม่-หางดง อ.หางดง เชียงใหม่',           18.7200, 98.9380],
  // Bangchak — Khon Kaen / Udon Thani (2)
  [ST(83), BANGCHAK_CO, 'Bangchak ขอนแก่น',              'ถนนมิตรภาพ เมืองขอนแก่น ขอนแก่น',                16.4325, 102.8363],
  [ST(84), BANGCHAK_CO, 'Bangchak อุดรธานี',             'ถนนมิตรภาพ เมืองอุดรธานี อุดรธานี',               17.4158, 102.7874],
  // Bangchak — Nakhon Ratchasima (1)
  [ST(85), BANGCHAK_CO, 'Bangchak โคราช มิตรภาพ',        'ถนนมิตรภาพ เมืองนครราชสีมา นครราชสีมา',          14.9792, 102.1003],

  // Caltex — Bangkok (5)
  [ST(86), CALTEX_CO, 'Caltex อโศก',              'ถนนสุขุมวิท เขตวัฒนา กรุงเทพมหานคร',                   13.7465, 100.5601],
  [ST(87), CALTEX_CO, 'Caltex สีลม',              'ถนนสีลม เขตบางรัก กรุงเทพมหานคร',                       13.7277, 100.5252],
  [ST(88), CALTEX_CO, 'Caltex พหลโยธิน',          'ถนนพหลโยธิน เขตจตุจักร กรุงเทพมหานคร',                  13.8252, 100.5573],
  [ST(89), CALTEX_CO, 'Caltex รามคำแหง',          'ถนนรามคำแหง เขตบึงกุ่ม กรุงเทพมหานคร',                  13.7553, 100.6702],
  [ST(90), CALTEX_CO, 'Caltex ธนบุรี',            'ถนนเพชรเกษม เขตภาษีเจริญ กรุงเทพมหานคร',                13.7228, 100.4824],
  // Caltex — Chonburi (2)
  [ST(91), CALTEX_CO, 'Caltex แหลมฉบัง พอร์ต',   'ถนนสุขุมวิท แหลมฉบัง ชลบุรี',                           13.0720, 100.8862],
  [ST(92), CALTEX_CO, 'Caltex พัทยา',             'ถนนสุขุมวิท อ.บางละมุง ชลบุรี',                          12.9151, 100.8953],
  // Caltex — Hat Yai (1)
  [ST(93), CALTEX_CO, 'Caltex หาดใหญ่',           'ถนนเพชรเกษม อ.หาดใหญ่ สงขลา',                           7.0202,  100.4682],
  // Caltex — Chiang Mai (1)
  [ST(94), CALTEX_CO, 'Caltex เชียงใหม่',         'ถนนซูเปอร์ไฮเวย์ เมืองเชียงใหม่ เชียงใหม่',             18.7882, 98.9923],
  // Caltex — Don Mueang (1)
  [ST(95), CALTEX_CO, 'Caltex ดอนเมือง',          'ถนนวิภาวดีรังสิต เขตดอนเมือง กรุงเทพมหานคร',            13.9123, 100.6070],
];

// ─── Drivers: DR(102–151) ─────────────────────────────────────────────────────
// [dr_num, full_name, ic_number, phone, email_prefix, isVan, score, status]
// Truck drivers (102–131): 8 000 THB/day, 250 L
// Van drivers  (132–151): 3 000 THB/day,  80 L
type DrvTuple = [number, string, string, string, string, boolean, number, string];
const driverData: DrvTuple[] = [
  // ── Truck drivers ──
  [102, 'สมชาย ใจดี',        '3-1001-23456-78-9', '+66 81-000-1001', 'somdee.j',       false, 82, 'active'],
  [103, 'วิชัย มานะ',         '3-1002-34567-89-0', '+66 81-000-1002', 'wichai.m',        false, 75, 'active'],
  [104, 'ประยูร รักดี',       '3-1003-45678-90-1', '+66 81-000-1003', 'prayoon.r',       false, 88, 'active'],
  [105, 'ธงชัย ศรีสุข',      '3-1004-56789-01-2', '+66 81-000-1004', 'thongchai.s',     false, 71, 'active'],
  [106, 'กิตติศักดิ์ บุญมี', '3-1005-67890-12-3', '+66 81-000-1005', 'kittisak.b',      false, 65, 'active'],
  [107, 'นิธิ ชัยดิษฐ์',     '3-1006-78901-23-4', '+66 81-000-1006', 'nithi.c',         false, 79, 'active'],
  [108, 'ชัยวัฒน์ สกุลดี',   '3-1007-89012-34-5', '+66 81-000-1007', 'chaiwat.s',       false, 84, 'active'],
  [109, 'อนุชา พงษ์ไทย',     '3-1008-90123-45-6', '+66 81-000-1008', 'anucha.p',        false, 77, 'active'],
  [110, 'สุรเดช นครไทย',      '3-1009-01234-56-7', '+66 81-000-1009', 'suradet.n',       false, 91, 'active'],
  [111, 'ประสิทธิ์ แสนสุข',  '3-1010-12345-67-8', '+66 81-000-1010', 'prasit.s',        false, 68, 'active'],
  [112, 'ยงยุทธ์ โชคดี',     '3-1011-23456-78-0', '+66 81-000-1011', 'yongyut.c',       false, 73, 'active'],
  [113, 'อดิเทพ อินทรา',      '3-1012-34567-89-1', '+66 81-000-1012', 'aditep.i',        false, 86, 'active'],
  [114, 'นัฐวุฒิ บุญถม',     '3-1013-45678-90-2', '+66 81-000-1013', 'nattawut.b',      false, 62, 'inactive'],
  [115, 'ณัฐพล ทองดี',       '3-1014-56789-01-3', '+66 81-000-1014', 'natthapon.t',     false, 80, 'active'],
  [116, 'วีระชัย ประดิษฐ์',  '3-1015-67890-12-4', '+66 81-000-1015', 'wirachai.p',      false, 74, 'active'],
  [117, 'สมพงษ์ วงศ์ไทย',    '3-1016-78901-23-5', '+66 81-000-1016', 'sompong.w',       false, 89, 'active'],
  [118, 'พิทักษ์ มีชัย',     '3-1017-89012-34-6', '+66 81-000-1017', 'pitak.m',         false, 58, 'suspended'],
  [119, 'อภิเดช สุขสม',      '3-1018-90123-45-7', '+66 81-000-1018', 'aphidet.s',       false, 76, 'active'],
  [120, 'จักรพงษ์ รุ่งเรือง', '3-1019-01234-56-8', '+66 81-000-1019', 'chakrapong.r',    false, 83, 'active'],
  [121, 'สิทธิชัย ภักดี',    '3-1020-12345-67-9', '+66 81-000-1020', 'sittisak.p',      false, 70, 'active'],
  [122, 'วรวุฒิ เจริญ',      '3-1021-23456-78-1', '+66 81-000-1021', 'worawut.c',       false, 85, 'active'],
  [123, 'ประสาน กาญจนา',     '3-1022-34567-89-2', '+66 81-000-1022', 'prasan.k',        false, 67, 'active'],
  [124, 'สนั่น สายใจ',       '3-1023-45678-90-3', '+66 81-000-1023', 'sanan.s',         false, 72, 'active'],
  [125, 'ทิวา รัตนา',        '3-1024-56789-01-4', '+66 81-000-1024', 'tiwa.r',          false, 90, 'active'],
  [126, 'เทพพิทักษ์ นาคา',   '3-1025-67890-12-5', '+66 81-000-1025', 'theppitak.n',     false, 64, 'active'],
  [127, 'บุญรอด ประทีป',     '3-1026-78901-23-6', '+66 81-000-1026', 'bunrod.p',        false, 81, 'active'],
  [128, 'มานิตย์ วิไล',      '3-1027-89012-34-7', '+66 81-000-1027', 'manit.w',         false, 78, 'active'],
  [129, 'ไพโรจน์ หงษ์ทอง',   '3-1028-90123-45-8', '+66 81-000-1028', 'phairoj.h',       false, 69, 'active'],
  [130, 'ชาตรี ดวงดาว',      '3-1029-01234-56-9', '+66 81-000-1029', 'chatri.d',        false, 87, 'active'],
  [131, 'พัฒนา แก้วมณี',     '3-1030-12345-67-0', '+66 81-000-1030', 'patthana.k',      false, 76, 'active'],
  // ── Van drivers ──
  [132, 'สุพรรณ ใจงาม',      '3-2001-23456-78-9', '+66 82-000-1001', 'suphan.j',        true,  80, 'active'],
  [133, 'มาลี สดชื่น',       '3-2002-34567-89-0', '+66 82-000-1002', 'malee.s',         true,  74, 'active'],
  [134, 'นงนุช เพชรแก้ว',    '3-2003-45678-90-1', '+66 82-000-1003', 'nongnuch.p',      true,  88, 'active'],
  [135, 'สุดา วรรณา',        '3-2004-56789-01-2', '+66 82-000-1004', 'suda.w',          true,  66, 'active'],
  [136, 'วิภา รักษา',        '3-2005-67890-12-3', '+66 82-000-1005', 'wipha.r',         true,  82, 'active'],
  [137, 'จินตนา สิทธิ์ดี',   '3-2006-78901-23-4', '+66 82-000-1006', 'jintana.s',       true,  75, 'active'],
  [138, 'สุภาพร ก้าวหน้า',   '3-2007-89012-34-5', '+66 82-000-1007', 'suphaporn.k',     true,  91, 'active'],
  [139, 'กัลยา สุขใจ',      '3-2008-90123-45-6', '+66 82-000-1008', 'kanlaya.s',       true,  70, 'active'],
  [140, 'นิตยา พูนผล',       '3-2009-01234-56-7', '+66 82-000-1009', 'nittaya.p',       true,  84, 'active'],
  [141, 'พรทิพย์ มงคล',      '3-2010-12345-67-8', '+66 82-000-1010', 'phontip.m',       true,  61, 'inactive'],
  [142, 'วิทยา สุวรรณ',      '3-2011-23456-78-0', '+66 82-000-1011', 'witthaya.s',      true,  77, 'active'],
  [143, 'ศักดิ์ชัย สว่าง',   '3-2012-34567-89-1', '+66 82-000-1012', 'sakchai.s',       true,  83, 'active'],
  [144, 'อุดม พาณิชย์',      '3-2013-45678-90-2', '+66 82-000-1013', 'udom.p',          true,  69, 'active'],
  [145, 'เกษม บุปผา',        '3-2014-56789-01-3', '+66 82-000-1014', 'kasem.b',         true,  78, 'active'],
  [146, 'พิชัย ลาภยิ่ง',     '3-2015-67890-12-4', '+66 82-000-1015', 'pichai.l',        true,  85, 'active'],
  [147, 'วันเพ็ญ เฉลิม',     '3-2016-78901-23-5', '+66 82-000-1016', 'wanpen.c',        true,  73, 'active'],
  [148, 'สุมาลี นิรันดร์',   '3-2017-89012-34-6', '+66 82-000-1017', 'sumalee.n',       true,  86, 'active'],
  [149, 'ณัฐนิดา พิมล',      '3-2018-90123-45-7', '+66 82-000-1018', 'nattnida.p',      true,  79, 'active'],
  [150, 'พิมพ์ใจ ชัยชนะ',    '3-2019-01234-56-8', '+66 82-000-1019', 'phimjai.c',       true,  92, 'active'],
  [151, 'อัมพร สิริมา',      '3-2020-12345-67-9', '+66 82-000-1020', 'amphon.s',        true,  67, 'active'],
];

// ─── Vehicles: VH(151–230) ────────────────────────────────────────────────────
// Bangkok trucks 151–170 · Bangkok vans 171–190
// Chonburi      191–198 · Chiang Mai   199–206
// Songkhla      207–214 · Khon Kaen   215–218
// Nakhon Ratch. 219–222 · Chiang Rai  223–226
// Nong Khai     227–228 · Tak          229–230
//
// [vh_num, plate, make, model, year, odo, fuelPct, lat, lng, tank, dr_num|null, status]
type VhTuple = [number, string, string, string, number, number, number, number|null, number|null, number, number|null, string];
const vehicleData: VhTuple[] = [
  // ── Bangkok heavy trucks (151–170) ──
  [151, 'กข 1001', 'Hino',     '700 SS',      2022, 312400, 62, 13.7643, 100.5754, 380, 102, 'active'],
  [152, 'กข 1002', 'Hino',     '700 SS',      2021, 287600, 45, 13.7248, 100.5858, 380, 103, 'active'],
  [153, 'กข 1003', 'Hino',     '700 SS',      2023, 198300, 78, 13.8147, 100.5595, 380, 104, 'active'],
  [154, 'กข 1004', 'Hino',     '700 SS',      2020, 421500, 28, 13.6705, 100.6128, 380, 105, 'maintenance'],
  [155, 'กข 1005', 'Hino',     '700 SS',      2024, 87200,  91, 13.7463, 100.5406, 380, null, 'idle'],
  [156, 'กค 2001', 'Isuzu',    'GXZ 360',     2022, 265800, 55, 13.8023, 100.7482, 360, 106, 'active'],
  [157, 'กค 2002', 'Isuzu',    'GXZ 360',     2021, 341200, 40, 13.5943, 100.7062, 360, 107, 'active'],
  [158, 'กค 2003', 'Isuzu',    'GXZ 360',     2023, 156700, 82, 13.7247, 100.7778, 360, 108, 'active'],
  [159, 'กค 2004', 'Isuzu',    'GXZ 360',     2020, 398400, 15, null,    null,     360, null, 'offline'],
  [160, 'กค 2005', 'Isuzu',    'GXZ 360',     2022, 234500, 67, 13.6903, 100.7502, 360, 109, 'active'],
  [161, 'กง 3001', 'Scania',   'R580',        2022, 278900, 51, 13.7643, 100.5754, 390, 110, 'active'],
  [162, 'กง 3002', 'Scania',   'R580',        2021, 356100, 33, 13.8841, 100.5553, 390, 111, 'active'],
  [163, 'กง 3003', 'Scania',   'R580',        2023, 143200, 88, 13.7248, 100.5858, 390, 112, 'active'],
  [164, 'กง 3004', 'Scania',   'R580',        2020, 412700, 22, 13.8023, 100.7482, 390, null, 'maintenance'],
  [165, 'กง 3005', 'Scania',   'R580',        2024, 61400,  95, 13.7463, 100.5406, 390, 113, 'idle'],
  [166, 'กจ 4001', 'Volvo',    'FH 540',      2022, 299300, 48, 13.6705, 100.6128, 400, 115, 'active'],
  [167, 'กจ 4002', 'Volvo',    'FH 540',      2021, 381600, 37, 13.5943, 100.7062, 400, 116, 'active'],
  [168, 'กจ 4003', 'Volvo',    'FH 540',      2023, 167900, 74, 13.7247, 100.7778, 400, 117, 'active'],
  [169, 'กจ 4004', 'Volvo',    'FH 540',      2024, 54800,  90, 13.6903, 100.7502, 400, 119, 'active'],
  [170, 'กจ 4005', 'Volvo',    'FH 540',      2020, 445200, 18, null,    null,     400, null, 'offline'],
  // ── Bangkok delivery vans (171–190) ──
  [171, 'กด 5001', 'Toyota',   'HiAce Commuter', 2023,  78400, 72, 13.7063, 100.5725, 70,  120, 'active'],
  [172, 'กด 5002', 'Toyota',   'HiAce Commuter', 2022,  112300, 55, 13.8054, 100.5735, 70,  121, 'active'],
  [173, 'กด 5003', 'Toyota',   'HiAce Commuter', 2021,  145600, 41, 13.6984, 100.6448, 70,  122, 'active'],
  [174, 'กด 5004', 'Toyota',   'HiAce Commuter', 2024,  32100,  88, 13.7281, 100.5385, 70,  123, 'active'],
  [175, 'กด 5005', 'Toyota',   'HiAce Commuter', 2022,  94700,  63, 13.7024, 100.6023, 70,  null, 'idle'],
  [176, 'กต 6001', 'Isuzu',    'NLR 130',        2022,  87600,  70, 13.8012, 100.7463, 90,  124, 'active'],
  [177, 'กต 6002', 'Isuzu',    'NLR 130',        2021,  123400, 48, 13.7465, 100.5601, 90,  125, 'active'],
  [178, 'กต 6003', 'Isuzu',    'NLR 130',        2023,  56200,  85, 13.7277, 100.5252, 90,  126, 'active'],
  [179, 'กต 6004', 'Isuzu',    'NLR 130',        2020,  178900, 22, null,    null,     90,  null, 'maintenance'],
  [180, 'กต 6005', 'Isuzu',    'NLR 130',        2022,  102300, 61, 13.8252, 100.5573, 90,  127, 'active'],
  [181, 'กถ 7001', 'Mitsubishi','Canter FE84',    2023,  64700,  77, 13.7553, 100.6702, 100, 128, 'active'],
  [182, 'กถ 7002', 'Mitsubishi','Canter FE84',    2022,  98100,  52, 13.7228, 100.4824, 100, 129, 'active'],
  [183, 'กถ 7003', 'Mitsubishi','Canter FE84',    2021,  131500, 38, 13.7063, 100.5725, 100, 130, 'active'],
  [184, 'กถ 7004', 'Mitsubishi','Canter FE84',    2024,  28900,  93, 13.8054, 100.5735, 100, 131, 'active'],
  [185, 'กถ 7005', 'Mitsubishi','Canter FE84',    2022,  115200, 44, 13.6984, 100.6448, 100, null, 'idle'],
  [186, 'กท 8001', 'Ford',     'Ranger Wildtrak', 2023,  51300,  81, 13.7281, 100.5385, 80,  132, 'active'],
  [187, 'กท 8002', 'Ford',     'Ranger Wildtrak', 2022,  83600,  58, 13.7024, 100.6023, 80,  133, 'active'],
  [188, 'กท 8003', 'Ford',     'Ranger Wildtrak', 2021,  117800, 34, 13.8012, 100.7463, 80,  134, 'active'],
  [189, 'กท 8004', 'Ford',     'Ranger Wildtrak', 2024,  19400,  96, 13.7465, 100.5601, 80,  135, 'active'],
  [190, 'กท 8005', 'Ford',     'Ranger Wildtrak', 2022,  76500,  62, 13.7277, 100.5252, 80,  136, 'active'],
  // ── Chonburi trucks (191–194): DR 137–140 ──
  [191, 'ชบ 1001', 'MAN',      'TGS 18.360',  2021, 221600, 57, 13.0789, 100.8839, 370, 137, 'active'],
  [192, 'ชบ 1002', 'MAN',      'TGS 18.360',  2022, 178400, 69, 13.1704, 100.9310, 370, 138, 'active'],
  [193, 'ชบ 1003', 'MAN',      'TGS 18.360',  2020, 312900, 31, 13.3598, 100.9840, 370, 139, 'active'],
  [194, 'ชบ 1004', 'MAN',      'TGS 18.360',  2023, 134500, 83, null,    null,     370, null, 'maintenance'],
  // ── Chonburi vans (195–198): DR 140, 142–144 (skip 141 inactive) ──
  [195, 'ชบ 5001', 'Toyota',   'HiAce Commuter', 2022,  89200,  66, 13.0720, 100.8862, 70,  140, 'active'],
  [196, 'ชบ 5002', 'Isuzu',    'NMR 130',        2021,  118700, 44, 12.9284, 100.8815, 90,  null,'idle'],
  [197, 'ชบ 5003', 'Toyota',   'HiAce Commuter', 2023,  47300,  87, 13.3603, 100.9782, 70,  142, 'active'],
  [198, 'ชบ 5004', 'Isuzu',    'NMR 130',        2022,  73100,  55, 12.9151, 100.8953, 90,  143, 'active'],
  // ── Chiang Mai trucks (199–202): DR 144–146 ──
  [199, 'ชม 1001', 'Hino',     '500 FC',      2021, 196800, 49, 18.7934, 98.9816, 250, 144, 'active'],
  [200, 'ชม 1002', 'Hino',     '500 FC',      2022, 154300, 71, 18.7200, 98.9380, 250, 145, 'active'],
  [201, 'ชม 1003', 'Hino',     '500 FC',      2020, 267400, 26, null,    null,    250, null, 'maintenance'],
  [202, 'ชม 1004', 'Isuzu',    'FVZ 300',     2023, 112600, 84, 18.7882, 98.9923, 230, 146, 'active'],
  // ── Chiang Mai vans (203–206): DR 147–150 ──
  [203, 'ชม 5001', 'Toyota',   'HiAce Commuter', 2022, 67400,  73, 18.7934, 98.9816, 70,  147, 'active'],
  [204, 'ชม 5002', 'Isuzu',    'NLR 130',        2021, 98200,  51, 18.7200, 98.9380, 90,  148, 'active'],
  [205, 'ชม 5003', 'Mitsubishi','Canter FE84',    2023, 43500,  88, 18.7882, 98.9923, 100, 149, 'active'],
  [206, 'ชม 5004', 'Toyota',   'HiAce Commuter', 2022, 81700,  60, 18.7934, 98.9816, 70,  150, 'active'],
  // ── Songkhla trucks (207–210): DR 151 + null fallback ──
  [207, 'สข 1001', 'Mercedes','Actros 2645',  2021, 234700, 53, 7.0088,  100.4726, 400, 151, 'active'],
  [208, 'สข 1002', 'Mercedes','Actros 2645',  2022, 187900, 67, 6.9883,  100.4549, 400, null,'active'],
  [209, 'สข 1003', 'Isuzu',   'FVZ 300',     2020, 298100, 34, 6.6389,  100.4236, 230, null,'active'],
  [210, 'สข 1004', 'Isuzu',   'FVZ 300',     2023, 121400, 81, null,    null,     230, null,'idle'],
  // ── Songkhla vans (211–214): null — txn CTE auto-assigns ──
  [211, 'สข 5001', 'Toyota',  'Hilux Revo',      2022, 88300,  64, 7.0003,  100.4752, 80,  null,'active'],
  [212, 'สข 5002', 'Toyota',  'Hilux Revo',      2021, 124600, 47, 7.1992,  100.5953, 80,  null,'active'],
  [213, 'สข 5003', 'Toyota',  'HiAce Commuter',  2023, 52100,  85, 7.0202,  100.4682, 70,  null,'active'],
  [214, 'สข 5004', 'Isuzu',   'NLR 130',         2022, 79400,  58, 6.9883,  100.4549, 90,  null,'active'],
  // ── Khon Kaen (215–218): null ──
  [215, 'ขก 1001', 'Hino',    '300 Series',  2021, 168200, 61, 16.4325, 102.8363, 200, null,'active'],
  [216, 'ขก 1002', 'Isuzu',   'NQR 160',     2022, 143700, 74, 16.4325, 102.8363, 210, null,'active'],
  [217, 'ขก 5001', 'Toyota',  'HiAce Commuter', 2022, 76900,  68, 16.4325, 102.8363, 70,  null,'active'],
  [218, 'ขก 5002', 'Isuzu',   'NLR 130',        2021, 101200, 50, 17.4158, 102.7874, 90,  null,'active'],
  // ── Nakhon Ratchasima (219–222): null ──
  [219, 'นม 1001', 'Hino',    '300 Series',  2020, 198700, 43, 14.9792, 102.1003, 200, null,'active'],
  [220, 'นม 1002', 'Isuzu',   'NQR 160',     2022, 132400, 77, 14.9792, 102.1003, 210, null,'active'],
  [221, 'นม 5001', 'Mitsubishi','Canter FE84',   2021, 89600,  62, 14.9792, 102.1003, 100, null,'active'],
  [222, 'นม 5002', 'Toyota',  'HiAce Commuter', 2023, 41200,  90, 14.9792, 102.1003, 70,  null,'idle'],
  // ── Chiang Rai (223–226): null ──
  [223, 'ชร 1001', 'Hino',    '500 FC',      2021, 178900, 55, 19.9075, 99.8293, 250, null,'active'],
  [224, 'ชร 1002', 'Isuzu',   'FVZ 300',     2022, 143200, 70, 20.4341, 99.8831, 230, null,'active'],
  [225, 'ชร 5001', 'Toyota',  'HiAce Commuter', 2022, 67800,  72, 19.9075, 99.8293, 70,  null,'active'],
  [226, 'ชร 5002', 'Toyota',  'Hilux Revo',     2021, 98400,  48, 20.4341, 99.8831, 80,  null,'active'],
  // ── Nong Khai (227–228): null ──
  [227, 'หค 1001', 'Hino',    '500 FC',         2020, 221300, 39, 17.8772, 102.7443, 250, null,'active'],
  [228, 'หค 5001', 'Toyota',  'HiAce Commuter', 2022, 73200,  68, 17.8772, 102.7443, 70,  null,'active'],
  // ── Tak / Mae Sot (229–230): null ──
  [229, 'ตก 1001', 'Scania',  'P360',           2021, 198600, 52, 16.7152, 98.5742,  350, null,'active'],
  [230, 'ตก 5001', 'Toyota',  'HiAce Commuter', 2022, 61400,  77, 16.8703, 99.1317,  70,  null,'active'],
];

// ─── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  // Step 1: ADD ENUM VALUE (must run outside a transaction in PostgreSQL)
  const enumClient = await pool.connect();
  try {
    await enumClient.query(`
      ALTER TYPE payment_method ADD VALUE IF NOT EXISTS 'promptpay'
    `);
    console.log('✓ payment_method enum: promptpay ready');
  } finally {
    enumClient.release();
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await seedEntities(client);
    await seedDynamic(client);
    await client.query('COMMIT');
    console.log('✓ Flash Express seed complete');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('✗ Seed failed — rolled back');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

// ─── Entity inserts (idempotent via ON CONFLICT DO NOTHING) ──────────────────
async function seedEntities(c: PoolClient) {
  // 1. Fuel companies
  for (const fc of fuelCos) {
    await c.query(`
      INSERT INTO companies (id, name, type, status, registration_no, email, branding)
      VALUES ($1,$2,'fuel_company','active',$3,$4,$5)
      ON CONFLICT (id) DO NOTHING
    `, [fc.id, fc.name, fc.reg, fc.email, JSON.stringify(fc.branding)]);
  }
  console.log('✓ fuel companies');

  // 2. Flash Express fleet company (linked to PTT as primary fuel partner)
  await c.query(`
    INSERT INTO fleet_companies (id, fuel_company_id, name, status, registration_no,
      address, phone, email, credit_limit_myr)
    VALUES ($1,$2,
      'Flash Express Co., Ltd. (แฟลช เอ็กซ์เพรส จำกัด)',
      'active','0105563119421',
      '1 อาคาร The PARQ ชั้น 8 ถนนรัชดาภิเษก แขวงคลองเตย กรุงเทพมหานคร 10110',
      '+66 2-826-5800','fleet@flashexpress.co.th',
      5000000.00)
    ON CONFLICT (id) DO NOTHING
  `, [FLASH_FLEET, PTT_CO]);
  console.log('✓ Flash Express fleet company');

  // 3. Users — three separate queries to keep param numbering unambiguous
  await c.query(`
    INSERT INTO users (id, email, password_hash, full_name, role, fleet_company_id)
    VALUES ($1,$2,$3,'นายสมชาย วิริยะ','FLEET_ADMIN',$4)
    ON CONFLICT (id) DO NOTHING
  `, [FLASH_ADMIN, 'admin@flashexpress.co.th', PASS, FLASH_FLEET]);

  await c.query(`
    INSERT INTO users (id, email, password_hash, full_name, role, fleet_company_id)
    VALUES ($1,$2,$3,'นางสาวมาลี จันทร์','FLEET_MANAGER',$4)
    ON CONFLICT (id) DO NOTHING
  `, [FLASH_MGR, 'manager@flashexpress.co.th', PASS, FLASH_FLEET]);

  await c.query(`
    INSERT INTO users (id, email, password_hash, full_name, role, fleet_company_id)
    VALUES ($1,$2,$3,'นายสมชาย ใจดี','DRIVER',$4)
    ON CONFLICT (id) DO NOTHING
  `, [FLASH_DRV, 'driver@flashexpress.co.th', PASS, FLASH_FLEET]);
  console.log('✓ users');

  // 4. Wallet account
  await c.query(`
    INSERT INTO wallet_accounts (fleet_company_id, balance_myr, credit_limit_myr, low_balance_alert)
    VALUES ($1, 2450000.00, 5000000.00, 500000.00)
    ON CONFLICT (fleet_company_id) DO NOTHING
  `, [FLASH_FLEET]);
  console.log('✓ wallet account');

  // 5. Policy
  await c.query(`
    INSERT INTO policies (id, fleet_company_id, name, allowed_fuel_types,
      daily_limit_myr, daily_limit_liters, monthly_limit_myr,
      allowed_hours_start, allowed_hours_end)
    VALUES ($1,$2,
      'นโยบายมาตรฐาน Flash Express',
      ARRAY['DIESEL','DIESEL_B10']::fuel_type[],
      8000, 250, 200000,
      '05:00','23:00')
    ON CONFLICT (id) DO NOTHING
  `, [FLASH_POL, FLASH_FLEET]);
  console.log('✓ policy');

  // 6. Stations
  for (const [id, co, name, addr, lat, lng] of stations) {
    await c.query(`
      INSERT INTO stations (id, company_id, name, address, lat, lng, is_active)
      VALUES ($1,$2,$3,$4,$5,$6,true)
      ON CONFLICT (id) DO NOTHING
    `, [id, co, name, addr, lat, lng]);
  }
  console.log(`✓ ${stations.length} stations`);

  // 7. Drivers
  for (const [drNum, name, ic, phone, emailPrefix, isVan, score, status] of driverData) {
    const id       = DR(drNum);
    const userId   = drNum === 102 ? FLASH_DRV : null;
    const limitMyr = isVan ? 3000 : 8000;
    const limitL   = isVan ? 80   : 250;
    const fuelArr  = isVan
      ? "ARRAY['DIESEL','RON95']::fuel_type[]"
      : "ARRAY['DIESEL','DIESEL_B10']::fuel_type[]";
    await c.query(`
      INSERT INTO drivers (id, fleet_company_id, user_id, full_name, ic_number, phone, email,
        license_no, license_expiry, status, daily_limit_myr, daily_limit_liters,
        allowed_fuel_types, benchmark_score)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'2028-12-31',$9,$10,$11,${fuelArr},$12)
      ON CONFLICT (id) DO NOTHING
    `, [id, FLASH_FLEET, userId, name, ic, phone,
        `${emailPrefix}@flashexpress.co.th`,
        `TH${String(drNum - 100).padStart(6, '0')}`,
        status, limitMyr, limitL, score]);
  }
  console.log(`✓ ${driverData.length} drivers`);

  // 8. Vehicles (all has_fuel_sensor=true per spec)
  for (const [vhNum, plate, make, model, year, odo, fuelPct, lat, lng, tank, drNum, status] of vehicleData) {
    const id       = VH(vhNum);
    const driverId = drNum ? DR(drNum) : null;
    const gpsAt    = lat ? '2026-04-30 18:00:00+07' : null;
    await c.query(`
      INSERT INTO vehicles (id, fleet_company_id, plate, make, model, year,
        fuel_type, status, odometer_km, fuel_level_pct,
        last_lat, last_lng, last_gps_at,
        has_fuel_sensor, tank_capacity_l, driver_id)
      VALUES ($1,$2,$3,$4,$5,$6,'DIESEL',$7,$8,$9,$10,$11,$12,true,$13,$14)
      ON CONFLICT (id) DO NOTHING
    `, [id, FLASH_FLEET, plate, make, model, year,
        status, odo, fuelPct,
        lat ?? null, lng ?? null, gpsAt,
        tank, driverId]);
  }
  console.log(`✓ ${vehicleData.length} vehicles`);
}

// ─── Dynamic data (delete-then-reinsert for idempotency) ─────────────────────
async function seedDynamic(c: PoolClient) {
  // Clear existing dynamic data for Flash Express
  await c.query(`DELETE FROM alerts        WHERE fleet_company_id = $1`, [FLASH_FLEET]);
  await c.query(`DELETE FROM benchmark_snapshots WHERE fleet_company_id = $1`, [FLASH_FLEET]);
  await c.query(`
    DELETE FROM subsidy_claims WHERE fleet_company_id = $1
  `, [FLASH_FLEET]);
  await c.query(`
    DELETE FROM wallet_ledger
    WHERE wallet_id = (SELECT id FROM wallet_accounts WHERE fleet_company_id = $1)
  `, [FLASH_FLEET]);
  await c.query(`
    DELETE FROM iot_events
    WHERE vehicle_id IN (SELECT id FROM vehicles WHERE fleet_company_id = $1)
  `, [FLASH_FLEET]);
  await c.query(`DELETE FROM transactions   WHERE fleet_company_id = $1`, [FLASH_FLEET]);
  console.log('✓ cleared existing dynamic data');

  // ── Transactions (~1 100 fills, Feb–Apr 2026) ──────────────────────────────
  await c.query(`
    WITH
      veh AS (
        SELECT id, driver_id, fuel_type, odometer_km,
               (ROW_NUMBER() OVER (ORDER BY id) - 1)::int AS rn,
               COUNT(*)           OVER ()::int             AS cnt
        FROM vehicles WHERE fleet_company_id = $1 AND status != 'offline'
      ),
      sts AS (
        SELECT id,
               (ROW_NUMBER() OVER (ORDER BY id) - 1)::int AS rn,
               COUNT(*)           OVER ()::int             AS cnt
        FROM stations WHERE company_id IN ($2,$3,$4)
      ),
      actdrv AS (
        SELECT id,
               (ROW_NUMBER() OVER (ORDER BY id) - 1)::int AS rn,
               COUNT(*)           OVER ()::int             AS cnt
        FROM drivers WHERE fleet_company_id = $1 AND status = 'active'
      ),
      series AS (SELECT generate_series(1,1100) AS g)
    INSERT INTO transactions (
      fleet_company_id, vehicle_id, driver_id, station_id,
      fuel_type, liters, unit_price_myr, total_myr, odometer_km,
      payment_method, status, subsidy_eligible, fueled_at
    )
    SELECT
      $1::uuid,
      v.id,
      COALESCE(
        v.driver_id,
        (SELECT id FROM actdrv WHERE rn = MOD(s.g * 11, (SELECT cnt FROM actdrv LIMIT 1)))
      ),
      st.id,
      v.fuel_type,
      -- Liters: heavy trucks >250k odo → 180–320; medium → 80–150; vans → 35–75
      CASE
        WHEN v.odometer_km > 250000 THEN (180 + MOD(s.g * 37, 141))::numeric(8,3)
        WHEN v.odometer_km > 100000 THEN ( 80 + MOD(s.g * 19,  71))::numeric(8,3)
        ELSE                             ( 35 + MOD(s.g * 13,  41))::numeric(8,3)
      END AS liters,
      -- Unit price THB/L (realistic Apr 2026 Thai pump prices)
      CASE v.fuel_type
        WHEN 'DIESEL'     THEN (40.44 + (MOD(s.g, 5) * 0.40))::numeric(6,4)
        WHEN 'DIESEL_B10' THEN (39.44 + (MOD(s.g, 5) * 0.40))::numeric(6,4)
        ELSE                  (45.04 + (MOD(s.g, 5) * 0.50))::numeric(6,4)
      END AS unit_price_myr,
      -- total
      ROUND((
        CASE
          WHEN v.odometer_km > 250000 THEN (180 + MOD(s.g * 37, 141))
          WHEN v.odometer_km > 100000 THEN ( 80 + MOD(s.g * 19,  71))
          ELSE                             ( 35 + MOD(s.g * 13,  41))
        END::numeric
        *
        CASE v.fuel_type
          WHEN 'DIESEL'     THEN (40.44 + (MOD(s.g, 5) * 0.40))
          WHEN 'DIESEL_B10' THEN (39.44 + (MOD(s.g, 5) * 0.40))
          ELSE                  (45.04 + (MOD(s.g, 5) * 0.50))
        END::numeric
      ), 2) AS total_myr,
      -- Odometer: walk backward from current so earliest fill has lowest reading
      GREATEST(10000,
        v.odometer_km - (1100 - s.g) * 180 + MOD(s.g * 73, 120)
      )::numeric(10,1),
      -- Payment: ~55% wallet, 25% promptpay, 20% card
      (CASE
        WHEN MOD(s.g, 20) IN (0,1,2,3,4) THEN 'promptpay'
        WHEN MOD(s.g, 20) IN (5,6,7,8)   THEN 'card'
        ELSE                                   'wallet'
      END)::payment_method,
      -- Status: 94% approved, 4% pending, 2% flagged
      (CASE
        WHEN MOD(s.g, 50) = 0 THEN 'flagged'
        WHEN MOD(s.g, 25) = 0 THEN 'pending'
        ELSE 'approved'
      END)::transaction_status,
      -- Subsidy eligible: ~30% of fills
      (MOD(s.g, 10) < 3),
      -- Timestamp: spread evenly over 89 days, session hours only (ICT UTC+7)
      '2026-02-01 00:00:00+07'::timestamptz
        + (((s.g - 1)::float * 89.0 / 1100.0)::int || ' days')::interval
        + ((CASE MOD(s.g, 3) WHEN 0 THEN 7 WHEN 1 THEN 13 ELSE 18 END
            + MOD(s.g * 7, 3)) || ' hours')::interval
        + (MOD(s.g * 17, 60) || ' minutes')::interval
    FROM series s
    CROSS JOIN LATERAL (
      SELECT id, driver_id, fuel_type, odometer_km
      FROM veh
      WHERE rn = MOD(s.g - 1, (SELECT cnt FROM veh LIMIT 1))
    ) v
    CROSS JOIN LATERAL (
      SELECT id FROM sts
      WHERE rn = MOD(s.g * 7 + MOD(s.g, 11),
                     (SELECT cnt FROM sts LIMIT 1))
    ) st
  `, [FLASH_FLEET, PTT_CO, BANGCHAK_CO, CALTEX_CO]);
  console.log('✓ ~1 100 transactions');

  // ── GPS km backfill ──────────────────────────────────────────────────────────
  await c.query(`
    WITH ordered AS (
      SELECT
        id, vehicle_id, fueled_at,
        odometer_km::numeric                                              AS odo,
        LAG(odometer_km::numeric) OVER (PARTITION BY vehicle_id ORDER BY fueled_at) AS prev_odo
      FROM transactions
      WHERE fleet_company_id = $1 AND odometer_km IS NOT NULL
    ),
    diffs AS (
      SELECT id,
             (odo - COALESCE(prev_odo, odo - 200))::numeric AS raw_diff
      FROM ordered
      WHERE odo > COALESCE(prev_odo, odo - 1)
    )
    UPDATE transactions t
    SET gps_km = ROUND(
      (CASE
        -- ~85% normal: within ±4 % of odometer diff
        WHEN MOD(ABS(hashtext(t.id::text)), 20) < 17
          THEN d.raw_diff * (0.97 + (MOD(ABS(hashtext(t.id::text)), 8))::numeric * 0.01)
        -- ~8% GPS > odo (driver hid km)
        WHEN MOD(ABS(hashtext(t.id::text)), 20) < 19
          THEN d.raw_diff * (1.15 + (MOD(ABS(hashtext(t.id::text)), 16))::numeric * 0.01)
        -- ~7% GPS < odo (inflated odometer)
        ELSE d.raw_diff * (0.80 - (MOD(ABS(hashtext(t.id::text)), 6))::numeric * 0.01)
      END)::numeric, 1)
    FROM diffs d
    WHERE t.id = d.id
  `, [FLASH_FLEET]);
  console.log('✓ gps_km backfill');

  // ── IoT fuel-sensor events (session-based, 30-min intervals, Feb–Apr 2026) ────
  // 30-min interval matches the anomaly-detection threshold (gapMinutes < 120)
  // and the chart null-sentinel threshold (45 min), so the sawtooth renders correctly.
  await c.query(`
    INSERT INTO iot_events (vehicle_id, event_type, payload, source, received_at)
    SELECT
      v.id,
      'fuel_level',
      jsonb_build_object(
        'volume_l',
          GREATEST(10.0, ROUND((
            v.tank_capacity_l::numeric * 0.92
            - (
                MOD(
                  FLOOR(EXTRACT(EPOCH FROM
                    (gs.ts - '2026-02-01 00:00:00+07'::timestamptz)) / 1800)::bigint,
                  (v.tank_capacity_l / 5 * 4)::bigint
                ) * 1.45
              )
            + (ABS(hashtext(v.id::text || gs.ts::text)) % 40 - 20) * 0.05
          )::numeric, 1)),
        'temp_c',
          ROUND((
            32.5
            + 4.5 * SIN(
                (EXTRACT(HOUR FROM gs.ts AT TIME ZONE 'Asia/Bangkok') - 7.0) * PI() / 12.0
              )
            + (ABS(hashtext(v.id::text)) % 20 - 10) * 0.1
          )::numeric, 1),
        'height_mm',
          GREATEST(30, ROUND((
            v.tank_capacity_l::numeric * 1.3
            - (
                MOD(
                  FLOOR(EXTRACT(EPOCH FROM
                    (gs.ts - '2026-02-01 00:00:00+07'::timestamptz)) / 1800)::bigint,
                  (v.tank_capacity_l / 5 * 4)::bigint
                ) * 1.875
              )
            + (ABS(hashtext(v.id::text || gs.ts::text)) % 40 - 20) * 0.4
          )::numeric, 0))
      ),
      'fuel_sensor',
      gs.ts
    FROM vehicles v
    CROSS JOIN LATERAL (
      SELECT gs AS ts
      FROM generate_series(
        '2026-02-01 06:00:00+07'::timestamptz,
        '2026-04-30 21:00:00+07'::timestamptz,
        '30 minutes'::interval
      ) gs
      WHERE EXTRACT(HOUR FROM gs AT TIME ZONE 'Asia/Bangkok') BETWEEN 6 AND 21
    ) gs
    WHERE v.fleet_company_id = $1
      AND v.has_fuel_sensor = true
      AND v.status != 'offline'
  `, [FLASH_FLEET]);
  console.log('✓ IoT fuel-sensor events');

  // ── Subsidy claims (Thai DOE programs, ~30% of eligible transactions) ────────
  await c.query(`
    INSERT INTO subsidy_claims (
      fleet_company_id, vehicle_id, driver_id, transaction_id,
      fuel_type, liters_claimed, subsidy_rate_myr, amount_myr,
      status, kpdn_ref, submitted_at, approved_at
    )
    SELECT
      t.fleet_company_id,
      t.vehicle_id,
      t.driver_id,
      t.id,
      t.fuel_type,
      t.liters,
      5.00::numeric(6,4),                 -- Thai diesel subsidy ~5 THB/L
      ROUND(t.liters * 5.00, 2),
      -- claimed (Feb), pending (Mar), pending (Apr)
      CASE WHEN t.fueled_at < '2026-03-01' THEN 'claimed' ELSE 'pending' END::subsidy_status,
      -- DOE reference: programme rotates 1-of-3 every 10 transactions
      CASE MOD(ABS(hashtext(t.id::text)), 3)
        WHEN 0 THEN 'DOE-TH-2026-THT-' || LPAD(FLOOR(EXTRACT(EPOCH FROM t.fueled_at)/3600)::text, 6,'0')
        WHEN 1 THEN 'DOE-TH-2026-MGT-' || LPAD(FLOOR(EXTRACT(EPOCH FROM t.fueled_at)/3600)::text, 6,'0')
        ELSE        'DOE-TH-2026-ESP-' || LPAD(FLOOR(EXTRACT(EPOCH FROM t.fueled_at)/3600)::text, 6,'0')
      END,
      CASE WHEN t.fueled_at < '2026-03-01'
        THEN t.fueled_at + INTERVAL '2 days' ELSE NULL END,
      CASE WHEN t.fueled_at < '2026-03-01'
        THEN t.fueled_at + INTERVAL '10 days' ELSE NULL END
    FROM transactions t
    WHERE t.fleet_company_id = $1
      AND t.subsidy_eligible = true
      AND t.status = 'approved'
  `, [FLASH_FLEET]);
  console.log('✓ subsidy claims');

  // ── Wallet ledger — top-ups + sample recent debits ───────────────────────────
  await c.query(`
    WITH w AS (SELECT id FROM wallet_accounts WHERE fleet_company_id = $1)
    INSERT INTO wallet_ledger (wallet_id, type, amount_myr, balance_after_myr, reference, note, created_at)
    SELECT w.id, l.type::ledger_type, l.amount, l.bal_after, l.ref, l.note, l.ts::timestamptz
    FROM w, (VALUES
      ('topup',  5000000.00,  5000000.00, 'TRF-TH-2026-0128', 'เติมเงินเริ่มต้น ม.ค. 2026',           '2026-01-28 10:00:00+07'),
      ('topup',  3000000.00,  7850000.00, 'TRF-TH-2026-0228', 'เติมเงิน ก.พ. 2026',                   '2026-02-28 10:00:00+07'),
      ('topup',  3000000.00,  5300000.00, 'TRF-TH-2026-0331', 'เติมเงิน มี.ค. 2026',                  '2026-03-31 10:00:00+07'),
      ('debit',   -82400.00,  5217600.00, NULL,                'เติมน้ำมัน รถ กข 1001 (หาดใหญ่)',       '2026-04-28 08:30:00+07'),
      ('debit',   -96150.00,  5121450.00, NULL,                'เติมน้ำมัน รถ กค 2001 (แหลมฉบัง)',     '2026-04-28 14:00:00+07'),
      ('debit',  -114300.00,  5007150.00, NULL,                'เติมน้ำมัน รถ กง 3001 (มาบตาพุด)',     '2026-04-29 07:15:00+07'),
      ('debit',   -71200.00,  4935950.00, NULL,                'เติมน้ำมัน รถ ชม 1001 (เชียงใหม่)',    '2026-04-29 13:45:00+07'),
      ('debit',   -58700.00,  4877250.00, NULL,                'เติมน้ำมัน รถ สข 1001 (สะเดา)',        '2026-04-30 09:00:00+07'),
      ('debit',   -43200.00,  4834050.00, NULL,                'เติมน้ำมัน รถ ชร 1001 (แม่สาย)',       '2026-04-30 15:30:00+07'),
      ('adjustment', -2384050.00, 2450000.00, 'ADJ-TH-2026-0430', 'ปรับยอดรวม ณ 30 เม.ย. 2026',      '2026-04-30 23:00:00+07')
    ) AS l(type, amount, bal_after, ref, note, ts)
  `, [FLASH_FLEET]);
  console.log('✓ wallet ledger');

  // ── Benchmark snapshots (monthly Feb–Apr) ────────────────────────────────────
  await c.query(`
    INSERT INTO benchmark_snapshots (
      fleet_company_id, snapshot_date, score,
      fuel_efficiency_score, compliance_score, idle_time_score, subsidy_capture_score,
      industry_avg_score, peer_percentile, ai_coaching_tip
    ) VALUES
      ($1, '2026-02-28', 71,  68, 74, 66, 76, 65, 62,
       'ลดการจอดเครื่องยนต์ติดของรถหนักในเส้นทางหาดใหญ่-สะเดา เพื่อประหยัดน้ำมัน 8–12%'),
      ($1, '2026-03-31', 74,  72, 77, 70, 77, 65, 67,
       'รถในชลบุรีมีประสิทธิภาพน้ำมันสูงสุด — ขยายรูปแบบการเติมน้ำมันไปยังเส้นทางกรุงเทพฯ'),
      ($1, '2026-04-30', 77,  75, 80, 74, 79, 65, 71,
       'ยื่นขอเงินอุดหนุน DOE รอบ ก.พ. ครบถ้วนแล้ว — ยื่นรอบ มี.ค. ภายใน 15 พ.ค.')
    ON CONFLICT (fleet_company_id, snapshot_date) DO UPDATE
      SET score = EXCLUDED.score,
          fuel_efficiency_score = EXCLUDED.fuel_efficiency_score,
          compliance_score      = EXCLUDED.compliance_score,
          idle_time_score       = EXCLUDED.idle_time_score,
          subsidy_capture_score = EXCLUDED.subsidy_capture_score,
          ai_coaching_tip       = EXCLUDED.ai_coaching_tip
  `, [FLASH_FLEET]);
  console.log('✓ benchmark snapshots');

  // ── Sample alerts ─────────────────────────────────────────────────────────────
  await c.query(`
    INSERT INTO alerts (fleet_company_id, severity, category, title, message,
      entity_type, is_acknowledged)
    VALUES
      ($1, 'warning',  'wallet',
       'ยอดเงินในกระเป๋าต่ำกว่าเกณฑ์',
       'ยอดเงินคงเหลือ 2.45 ล้านบาท ต่ำกว่าเกณฑ์แจ้งเตือน 5 ล้านบาท — กรุณาเติมเงิน',
       NULL, false),
      ($1, 'warning',  'anomaly',
       'เติมน้ำมันปริมาณสูงผิดปกติ — สะเดา',
       'รถ สข 1001 เติมน้ำมัน 318 ลิตร ที่ PTT สถานี สะเดา เกินโควต้ารายวัน 27%',
       'transaction', false),
      ($1, 'info',     'subsidy',
       'ใบเรียกร้องเงินอุดหนุน DOE รอบ ก.พ. อนุมัติแล้ว',
       'ได้รับเงินอุดหนุนรวม 312,450 บาท จากโครงการ ช่วยไทย ช่วยชาติ (DOE-TH-2026-THT)',
       NULL, true),
      ($1, 'critical', 'policy',
       'รถออกนอกพื้นที่เส้นทางที่กำหนด',
       'รถ ตก 1001 รายงาน GPS ที่พม่า (ฝั่ง Myawaddy) เกิน 2 กม. จากด่านแม่สอด',
       'vehicle', false)
  `, [FLASH_FLEET]);
  console.log('✓ alerts');
}

main().catch((err) => { console.error(err); process.exit(1); });
