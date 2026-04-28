-- Migration: Policy Violations Seed
-- Inserts ~10 policy alerts per fleet into alerts table
-- Sets is_anomaly=true on linked transactions

DO $$
DECLARE
  -- Fleet company IDs
  fleet1 UUID := '20000000-0000-0000-0000-000000000001'; -- KL Express
  fleet2 UUID := '20000000-0000-0000-0000-000000000002'; -- MegaTrans
  fleet3 UUID := '20000000-0000-0000-0000-000000000003'; -- Rapid Courier
  fleet4 UUID := '20000000-0000-0000-0000-000000000004'; -- Northern Freight
  fleet5 UUID := '20000000-0000-0000-0000-000000000005'; -- Green Mile

  -- Temp holders
  txn_ids  UUID[];
  veh_ids  UUID[];
  txn_id   UUID;
  veh_id   UUID;

BEGIN

  -- ────────────────────────────────────────────────
  -- Helper: pick real transaction UUIDs per fleet
  -- ────────────────────────────────────────────────

  -- KL Express transactions
  SELECT ARRAY(
    SELECT id FROM transactions
    WHERE fleet_company_id = fleet1
    ORDER BY fueled_at DESC
    LIMIT 30
  ) INTO txn_ids;

  -- Off-hours fueling (23:30 or late night transactions)
  txn_id := txn_ids[1];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet1, 'critical', 'policy',
    'Off-Hours Fueling Detected',
    'Vehicle fueled at 23:47 — outside approved window (06:00–22:00). Unauthorised after-hours access.',
    'transaction', txn_id, false,
    'Transaction timestamp falls outside the fleet''s approved fueling window. Night-time fueling without pre-approval is a policy breach and a common vector for fuel theft.',
    NOW() - INTERVAL '1 day');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Off-hours fueling: transaction occurred outside approved 06:00–22:00 window' WHERE id=txn_id;

  -- Daily liter limit exceeded
  txn_id := txn_ids[3];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet1, 'critical', 'policy',
    'Daily Fuel Limit Exceeded',
    'Vehicle dispensed 142 L today against a 120 L daily cap. Excess: 22 L.',
    'transaction', txn_id, false,
    'Cumulative daily volume for this vehicle crossed the policy threshold. This could indicate tank top-ups for a secondary vehicle, or a sensor fault inflating the reading.',
    NOW() - INTERVAL '2 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Daily liter limit exceeded: 142L dispensed vs 120L cap' WHERE id=txn_id;

  -- Disallowed fuel type (RON97 when only RON95/DIESEL allowed)
  txn_id := txn_ids[5];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet1, 'warning', 'policy',
    'Disallowed Fuel Type Used',
    'Vehicle fueled with RON97. Fleet policy restricts fueling to RON95 and Diesel only.',
    'transaction', txn_id, false,
    'RON97 premium fuel was dispensed for a vehicle not approved for premium grade. This generates unnecessary cost differential and may indicate misuse of fleet card at unmonitored pumps.',
    NOW() - INTERVAL '3 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Disallowed fuel type: RON97 used, policy allows RON95/Diesel only' WHERE id=txn_id;

  -- Geofence breach
  txn_id := txn_ids[7];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet1, 'critical', 'policy',
    'Geofence Breach — Fueling Outside Approved Zone',
    'Transaction recorded at station outside the approved Klang Valley zone (radius 80 km from HQ).',
    'transaction', txn_id, false,
    'Vehicle fueled at a station 124 km from the fleet HQ geofence boundary. This may indicate unauthorised route deviation or card sharing. Compare with GPS trip log for that date.',
    NOW() - INTERVAL '4 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Geofence breach: fueling station 124km outside approved zone' WHERE id=txn_id;

  -- Off-hours fueling (acknowledged — historical)
  txn_id := txn_ids[9];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet1, 'warning', 'policy',
    'Off-Hours Fueling — Reviewed',
    'Vehicle fueled at 22:15. Driver submitted overtime log; approved by manager.',
    'transaction', txn_id, true,
    'Off-hours fueling detected. Driver provided overtime documentation; violation reviewed and acknowledged.',
    NOW() - INTERVAL '6 days');

  -- Liter limit exceeded (vehicle-level alert)
  SELECT ARRAY(SELECT id FROM vehicles WHERE fleet_company_id=fleet1 ORDER BY created_at LIMIT 10) INTO veh_ids;
  veh_id := veh_ids[1];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet1, 'warning', 'policy',
    'Vehicle Approaching Monthly Fuel Cap',
    'Vehicle WBA 1122 has consumed 94% of its monthly 500L cap. 3 days remaining in the cycle.',
    'vehicle', veh_id, false,
    'Monthly consumption tracking shows this vehicle is on pace to exceed its budget allocation. Recommend reviewing upcoming scheduled trips or adjusting the cap proactively.',
    NOW() - INTERVAL '1 day');

  -- Disallowed fuel type (vehicle-level, second instance)
  veh_id := veh_ids[3];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet1, 'warning', 'policy',
    'Repeated Disallowed Fuel Type',
    'Vehicle has fueled with RON97 on 3 separate occasions this month.',
    'vehicle', veh_id, false,
    'Pattern of non-compliant fuel type selection detected. Second occurrence within 14 days for this vehicle. Escalation recommended if behaviour persists.',
    NOW() - INTERVAL '2 days');

  -- Off-hours fueling (third instance for fleet1)
  txn_id := txn_ids[11];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet1, 'warning', 'policy',
    'Off-Hours Fueling — Pending Review',
    'Vehicle fueled at 01:12. No pre-authorisation on record. Awaiting driver explanation.',
    'transaction', txn_id, false,
    'Early morning fueling with no logged trip or pre-auth. Flagged for fleet manager review.',
    NOW() - INTERVAL '12 hours');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Off-hours fueling: 01:12, no pre-authorisation on record' WHERE id=txn_id;

  -- Geofence breach (acknowledged)
  txn_id := txn_ids[13];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet1, 'warning', 'policy',
    'Geofence Deviation — Approved Route',
    'Vehicle fueled outside zone but within pre-approved alternate route for highway delivery.',
    'transaction', txn_id, true,
    'Geofence alert triggered but cross-checked with approved route deviation request submitted 2 days prior.',
    NOW() - INTERVAL '5 days');

  -- Daily limit: second vehicle
  txn_id := txn_ids[15];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet1, 'critical', 'policy',
    'Daily Fuel Cap Breached — 2nd Incident',
    'Second vehicle this week to exceed the 120 L/day limit. 155 L dispensed in a single session.',
    'transaction', txn_id, false,
    'Unusual single-session fill volume. Tank capacity may not support this volume legitimately — cross-check vehicle tank spec. Possible multi-vehicle top-up using a single card.',
    NOW() - INTERVAL '3 hours');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Daily limit breached: 155L in single session, cap is 120L/day' WHERE id=txn_id;

  -- ────────────────────────────────────────────────
  -- FLEET 2: MegaTrans Distribution
  -- ────────────────────────────────────────────────

  SELECT ARRAY(SELECT id FROM transactions WHERE fleet_company_id=fleet2 ORDER BY fueled_at DESC LIMIT 30) INTO txn_ids;
  SELECT ARRAY(SELECT id FROM vehicles WHERE fleet_company_id=fleet2 ORDER BY created_at LIMIT 10) INTO veh_ids;

  txn_id := txn_ids[1];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet2, 'critical', 'policy', 'Off-Hours Fueling Detected',
    'Vehicle fueled at 00:23 — no night-shift authorisation on record.',
    'transaction', txn_id, false,
    'Midnight fueling with no logged shift or trip. High-risk window for fuel card misuse.',
    NOW() - INTERVAL '1 day');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Off-hours fueling at 00:23 without authorisation' WHERE id=txn_id;

  txn_id := txn_ids[3];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet2, 'warning', 'policy', 'Daily Liter Limit Exceeded',
    'Vehicle exceeded 150 L daily cap — 178 L dispensed across 2 transactions.',
    'transaction', txn_id, false,
    'Two fill events on the same day pushed the vehicle past its daily allocation. Review whether both fills were for the same vehicle.',
    NOW() - INTERVAL '2 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Daily limit exceeded: 178L vs 150L cap across 2 transactions' WHERE id=txn_id;

  txn_id := txn_ids[5];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet2, 'warning', 'policy', 'Disallowed Fuel Type — Diesel B10',
    'Fleet policy restricts Diesel only. Diesel B10 was used — not included in subsidy claim.',
    'transaction', txn_id, false,
    'Diesel B10 dispensed for a vehicle whose policy allows standard Diesel only. B10 is not covered under the current KPDN subsidy claim, causing a compliance gap.',
    NOW() - INTERVAL '3 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Disallowed fuel type: Diesel B10 used, policy allows Diesel only' WHERE id=txn_id;

  txn_id := txn_ids[7];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet2, 'critical', 'policy', 'Geofence Breach — Penang Region',
    'Vehicle fueled in Penang — 350 km outside approved Klang Valley + Negeri Sembilan zone.',
    'transaction', txn_id, false,
    'Major geofence exceedance. No delivery manifest covers Penang for this fleet this month. Possible vehicle theft or card sharing.',
    NOW() - INTERVAL '4 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Geofence breach: fueling in Penang, 350km outside approved zone' WHERE id=txn_id;

  veh_id := veh_ids[1];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet2, 'warning', 'policy', 'Monthly Budget Cap Warning',
    'Vehicle at 88% of monthly RM 2,000 fuel budget with 9 days remaining.',
    'vehicle', veh_id, false,
    'Spending pace suggests the vehicle will exceed its monthly budget before the period ends. Consider restricting additional fills or requesting a budget review.',
    NOW() - INTERVAL '1 day');

  txn_id := txn_ids[9];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet2, 'warning', 'policy', 'Off-Hours Fueling — Driver Explanation Received',
    'Late-night fueling at 23:55. Driver cited emergency breakdown; ticket #BKD-0482 attached.',
    'transaction', txn_id, true,
    'Off-hours fueling verified against breakdown report. Acknowledged with supporting documentation.',
    NOW() - INTERVAL '7 days');

  txn_id := txn_ids[11];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet2, 'critical', 'policy', 'Simultaneous Dual-Fill Detected',
    'Two transactions for the same vehicle within 8 minutes at different pumps. Possible card clone.',
    'transaction', txn_id, false,
    'Concurrency anomaly: same fleet card used at two dispensers within minutes. Physical impossibility suggests card duplication or a rogue pump reading. Immediate card suspension recommended.',
    NOW() - INTERVAL '18 hours');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Simultaneous dual-fill: same card used at two pumps within 8 minutes' WHERE id=txn_id;

  txn_id := txn_ids[13];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet2, 'warning', 'policy', 'Disallowed Fuel Type — RON97 (Repeat)',
    'Vehicle fueled with RON97 for the second time. Policy allows RON95/Diesel only.',
    'transaction', txn_id, false,
    'Repeat non-compliant fuel selection. Driver may be confusing pump lanes or intentionally choosing premium grade. Retrain recommended.',
    NOW() - INTERVAL '5 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Repeat disallowed fuel type: RON97 (2nd occurrence this month)' WHERE id=txn_id;

  txn_id := txn_ids[15];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet2, 'warning', 'policy', 'Geofence Alert — Johor Bahru',
    'Fueling recorded in JB — outside approved central region zone.',
    'transaction', txn_id, false,
    'Station is 280 km from nearest approved zone boundary. No active delivery order found for JB route this week.',
    NOW() - INTERVAL '2 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Geofence breach: fueling in JB, 280km outside approved zone' WHERE id=txn_id;

  txn_id := txn_ids[17];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet2, 'critical', 'policy', 'Daily Cap Breach — Heavy Vehicle',
    'Heavy truck dispensed 310 L — cap is 280 L/day for this vehicle class.',
    'transaction', txn_id, false,
    'Heavy vehicle exceeded its class-based daily limit. Verify tank size against vehicle registration spec; could indicate tanker top-up misuse.',
    NOW() - INTERVAL '6 hours');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Daily cap breach: 310L vs 280L cap for heavy vehicle class' WHERE id=txn_id;

  -- ────────────────────────────────────────────────
  -- FLEET 3: Rapid Courier Services
  -- ────────────────────────────────────────────────

  SELECT ARRAY(SELECT id FROM transactions WHERE fleet_company_id=fleet3 ORDER BY fueled_at DESC LIMIT 30) INTO txn_ids;
  SELECT ARRAY(SELECT id FROM vehicles WHERE fleet_company_id=fleet3 ORDER BY created_at LIMIT 10) INTO veh_ids;

  txn_id := txn_ids[1];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet3, 'critical', 'policy', 'Off-Hours Fueling — 03:30',
    'Vehicle fueled at 03:30. No active shift or scheduled delivery at that time.',
    'transaction', txn_id, false,
    'Deep-night fueling event with no operational justification. High-risk window consistent with siphoning or card sharing patterns.',
    NOW() - INTERVAL '1 day');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Off-hours fueling at 03:30, no active shift record' WHERE id=txn_id;

  txn_id := txn_ids[3];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet3, 'warning', 'policy', 'Daily Liter Limit Exceeded',
    '95 L dispensed against a 80 L/day cap for light-duty courier vehicle.',
    'transaction', txn_id, false,
    'Light courier vehicle exceeded its volume cap. High daily fuel volume relative to vehicle class — verify tank spec and route length.',
    NOW() - INTERVAL '3 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Daily limit exceeded: 95L vs 80L cap for light-duty vehicle' WHERE id=txn_id;

  txn_id := txn_ids[5];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet3, 'warning', 'policy', 'Disallowed Fuel Type — RON97',
    'Courier van fueled with RON97. Policy restricts to RON95 only for light vehicles.',
    'transaction', txn_id, false,
    'Premium fuel grade used for a light courier vehicle without an approved exemption. Adds unnecessary cost and sets a precedent for non-compliance.',
    NOW() - INTERVAL '4 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Disallowed fuel type: RON97 used for light vehicle (RON95 only)' WHERE id=txn_id;

  txn_id := txn_ids[7];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet3, 'critical', 'policy', 'Geofence Breach — East Malaysia Station',
    'Transaction recorded at a station in Sabah — not in fleet operating region.',
    'transaction', txn_id, false,
    'Fueling recorded over 1,200 km from the fleet''s Peninsular Malaysia zone. Cross-border transaction likely indicates card sharing or fraudulent use.',
    NOW() - INTERVAL '6 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Geofence breach: fueling in Sabah, over 1200km outside operating region' WHERE id=txn_id;

  veh_id := veh_ids[2];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet3, 'warning', 'policy', 'Vehicle Over Monthly Budget',
    'Courier vehicle has exceeded its RM 800/month fuel budget by RM 143.',
    'vehicle', veh_id, false,
    'Monthly fuel spend cap breached. Budget overrun may reflect genuine route expansion or misuse. Compare with dispatch records for the month.',
    NOW() - INTERVAL '2 days');

  txn_id := txn_ids[9];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet3, 'warning', 'policy', 'Repeated Off-Hours Fill — Same Driver',
    'Third off-hours fueling event this month attributed to same driver. Pattern escalated.',
    'transaction', txn_id, false,
    'Recurring late-night fueling by the same driver without pre-authorisation. Pattern suggests systematic misuse rather than isolated incidents. HR escalation recommended.',
    NOW() - INTERVAL '12 hours');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Repeated off-hours fueling: 3rd incident this month by same driver' WHERE id=txn_id;

  txn_id := txn_ids[11];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet3, 'warning', 'policy', 'Fill While Engine Running — Sensor Alert',
    'IoT sensor detected fuel fill while engine state was logged as ON.',
    'transaction', txn_id, false,
    'Filling while engine is running is a safety violation and may indicate tampered sensor data to mask the actual fill time or volume.',
    NOW() - INTERVAL '2 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Safety violation: fill detected while engine state = ON' WHERE id=txn_id;

  txn_id := txn_ids[13];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet3, 'critical', 'policy', 'Daily Cap Breach — Acknowledged',
    'Vehicle exceeded 80L cap (92L actual). Approved for one-time exception by fleet manager.',
    'transaction', txn_id, true,
    'Daily limit breach reviewed; manager-approved exception for long-haul delivery run. Acknowledged.',
    NOW() - INTERVAL '8 days');

  txn_id := txn_ids[15];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet3, 'warning', 'policy', 'Geofence Deviation — Kedah',
    'Vehicle fueled in Kedah — outside Klang Valley + Johor approved region.',
    'transaction', txn_id, false,
    'Station is outside the approved delivery corridor. Closest delivery point on record is 190 km away. Verify route assignment.',
    NOW() - INTERVAL '3 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Geofence deviation: fueling in Kedah, outside approved corridor' WHERE id=txn_id;

  txn_id := txn_ids[17];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet3, 'critical', 'policy', 'Double Swipe — Possible Fraud',
    'Fleet card swiped twice in 3 minutes. Second transaction reversed but first recorded.',
    'transaction', txn_id, false,
    'Double-swipe at pump terminal. First transaction approved and recorded; second declined. Review pump log to confirm volumes match card record.',
    NOW() - INTERVAL '5 hours');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Double swipe: card swiped twice in 3 minutes at same terminal' WHERE id=txn_id;

  -- ────────────────────────────────────────────────
  -- FLEET 4: Northern Freight Sdn Bhd
  -- ────────────────────────────────────────────────

  SELECT ARRAY(SELECT id FROM transactions WHERE fleet_company_id=fleet4 ORDER BY fueled_at DESC LIMIT 30) INTO txn_ids;
  SELECT ARRAY(SELECT id FROM vehicles WHERE fleet_company_id=fleet4 ORDER BY created_at LIMIT 10) INTO veh_ids;

  txn_id := txn_ids[1];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet4, 'critical', 'policy', 'Off-Hours Fueling — No Shift Log',
    'Lorry fueled at 02:15. No night shift scheduled for the vehicle that date.',
    'transaction', txn_id, false,
    'Lorry fueled mid-night without an active shift assignment. Cross-reference with driver attendance records and GPS ping for that hour.',
    NOW() - INTERVAL '1 day');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Off-hours fueling at 02:15 without active shift assignment' WHERE id=txn_id;

  txn_id := txn_ids[3];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet4, 'warning', 'policy', 'Liter Cap Exceeded — Heavy Lorry',
    '290 L dispensed against a 250 L/day cap for this vehicle class.',
    'transaction', txn_id, false,
    'Heavy lorry exceeded daily volume limit. Overfill may indicate that a supplementary container was being filled using the fleet card.',
    NOW() - INTERVAL '2 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Daily cap exceeded: 290L vs 250L cap for heavy lorry' WHERE id=txn_id;

  txn_id := txn_ids[5];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet4, 'warning', 'policy', 'Disallowed Fuel — Diesel B10',
    'Vehicle policy limits to standard Diesel. Diesel B10 blend dispensed at station.',
    'transaction', txn_id, false,
    'B10 blend not approved under fleet''s KPDN subsidy agreement. Claim may be rejected if submitted with B10 transactions included.',
    NOW() - INTERVAL '3 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Disallowed fuel type: Diesel B10, not covered by fleet KPDN agreement' WHERE id=txn_id;

  txn_id := txn_ids[7];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet4, 'critical', 'policy', 'Geofence Breach — Southern Corridor',
    'Lorry fueled in Johor — fleet operates exclusively in Northern corridor (Kedah–Perak–Penang).',
    'transaction', txn_id, false,
    'Transaction origin is 500+ km outside the fleet''s approved Northern Corridor operating zone. No manifest record for a Johor route this month. Escalate immediately.',
    NOW() - INTERVAL '4 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Major geofence breach: fueling in Johor, 500km outside Northern Corridor zone' WHERE id=txn_id;

  veh_id := veh_ids[1];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet4, 'warning', 'policy', 'Vehicle Monthly Cap Warning',
    'Primary freight lorry at 91% of monthly 1,200 L fuel budget with 6 days left.',
    'vehicle', veh_id, false,
    'Lorry is on pace to exceed its monthly volume budget. Consider pre-authorising a budget extension or restricting non-essential trips for the remainder of the period.',
    NOW() - INTERVAL '1 day');

  txn_id := txn_ids[9];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet4, 'warning', 'policy', 'Off-Hours Fueling — Acknowledged',
    'Early morning fill at 04:45 verified against long-haul departure schedule.',
    'transaction', txn_id, true,
    'Off-hours fueling pre-approved for long-haul Penang–KL overnight run. Documentation attached.',
    NOW() - INTERVAL '6 days');

  txn_id := txn_ids[11];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet4, 'warning', 'policy', 'Rapid Back-to-Back Fills',
    'Two fills at same station within 90 minutes — 240 L total across two transactions.',
    'transaction', txn_id, false,
    'Sequential fills at the same pump in a short window may indicate tank overfill attempt or filling an external container. Verify pump receipt totals against tank capacity spec.',
    NOW() - INTERVAL '2 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Back-to-back fills: 240L across 2 transactions within 90 minutes' WHERE id=txn_id;

  txn_id := txn_ids[13];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet4, 'critical', 'policy', 'Daily Liter Cap Breached — 3rd Time',
    'Third vehicle this month to exceed daily volume cap. Fleet-wide policy compliance at 74%.',
    'transaction', txn_id, false,
    'Repeated daily limit breaches across multiple vehicles signals a systemic policy compliance gap. Recommend driver re-briefing and tighter card limit enforcement at the gateway level.',
    NOW() - INTERVAL '8 hours');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Daily cap breach: 3rd vehicle this month to exceed daily limit' WHERE id=txn_id;

  txn_id := txn_ids[15];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet4, 'warning', 'policy', 'Geofence Deviation — Unregistered Station',
    'Vehicle fueled at a station not in the approved Caltex network list.',
    'transaction', txn_id, false,
    'Station used is not registered in the fleet''s approved Caltex station list. Subsidy claim for this transaction may be rejected. Add station to approved list if route is valid.',
    NOW() - INTERVAL '3 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Fueling at non-approved station not in Caltex network list' WHERE id=txn_id;

  -- ────────────────────────────────────────────────
  -- FLEET 5: Green Mile Haulage
  -- ────────────────────────────────────────────────

  SELECT ARRAY(SELECT id FROM transactions WHERE fleet_company_id=fleet5 ORDER BY fueled_at DESC LIMIT 30) INTO txn_ids;
  SELECT ARRAY(SELECT id FROM vehicles WHERE fleet_company_id=fleet5 ORDER BY created_at LIMIT 10) INTO veh_ids;

  txn_id := txn_ids[1];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet5, 'critical', 'policy', 'Off-Hours Fueling — 22:48',
    'Vehicle fueled at 22:48 — 48 minutes past the 22:00 approved cut-off.',
    'transaction', txn_id, false,
    'Minor window breach but no shift justification on file. Second occurrence this week for this driver.',
    NOW() - INTERVAL '1 day');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Off-hours fueling at 22:48, 48 minutes past 22:00 cut-off' WHERE id=txn_id;

  txn_id := txn_ids[3];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet5, 'warning', 'policy', 'Daily Liter Limit Exceeded',
    'Van dispensed 110 L against an 80 L/day cap for cargo vans.',
    'transaction', txn_id, false,
    'Cargo van volume cap exceeded by 37.5%. Verify if the vehicle was towing an additional trailer requiring extra fuel.',
    NOW() - INTERVAL '2 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Daily limit exceeded: 110L vs 80L cap for cargo van' WHERE id=txn_id;

  txn_id := txn_ids[5];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet5, 'warning', 'policy', 'Disallowed Fuel — RON97 at Highway Pump',
    'Highway station only had RON97. Driver selected RON97 without seeking alternative.',
    'transaction', txn_id, false,
    'Driver should have proceeded to next station with approved fuel grade rather than using RON97. Fleet policy provides no exception for station unavailability without manager sign-off.',
    NOW() - INTERVAL '3 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Disallowed fuel type: RON97 used without approved exception' WHERE id=txn_id;

  txn_id := txn_ids[7];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet5, 'critical', 'policy', 'Geofence Breach — Pahang',
    'Vehicle fueled in Pahang interior — 200 km from nearest approved station in the eastern corridor.',
    'transaction', txn_id, false,
    'Significant deviation from approved routes. No active delivery to Pahang interior this week. Review GPS trail for the full journey.',
    NOW() - INTERVAL '4 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Geofence breach: fueling in Pahang interior, 200km from approved corridor' WHERE id=txn_id;

  veh_id := veh_ids[1];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet5, 'warning', 'policy', 'Approaching Monthly Budget Limit',
    'Fleet''s fuel spend at 89% of monthly RM 15,000 budget. 11 days remaining.',
    'vehicle', veh_id, false,
    'Current burn rate projects a RM 1,800 budget overrun by month end. Prioritise essential routes and defer non-critical delivery runs.',
    NOW() - INTERVAL '1 day');

  txn_id := txn_ids[9];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet5, 'warning', 'policy', 'Late-Night Fueling — Shift Verified',
    'Fueling at 23:15 verified against night delivery shift manifest.',
    'transaction', txn_id, true,
    'Off-hours alert triggered; cross-referenced with approved night delivery shift. Acknowledged.',
    NOW() - INTERVAL '5 days');

  txn_id := txn_ids[11];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet5, 'warning', 'policy', 'Rapid Sequential Fills',
    'Two transactions 45 minutes apart at same station. Combined 185 L.',
    'transaction', txn_id, false,
    'Back-to-back fills suggest possible jerry-can top-up alongside vehicle tank fill. Inspect vehicle for unauthorized auxiliary containers.',
    NOW() - INTERVAL '3 days');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Sequential fills: 185L combined across 2 transactions 45 min apart' WHERE id=txn_id;

  txn_id := txn_ids[13];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet5, 'critical', 'policy', 'Daily Cap Breach — Premium Vehicle',
    'Refrigerated lorry dispensed 320 L; approved cap is 280 L/day for refrigerated class.',
    'transaction', txn_id, false,
    'Refrigerated lorry exceeded its class-specific daily cap. Higher fuel use may be partially explained by reefer unit consumption — review if reefer-unit fuel is being tracked separately.',
    NOW() - INTERVAL '6 hours');
  UPDATE transactions SET is_anomaly=true, anomaly_reason='Daily cap breach: 320L vs 280L cap for refrigerated lorry class' WHERE id=txn_id;

  txn_id := txn_ids[15];
  INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, is_acknowledged, ai_reason, created_at)
  VALUES (fleet5, 'warning', 'policy', 'Geofence — Approved Alternate Route',
    'Vehicle fueled at approved exception station on the North-South Highway corridor.',
    'transaction', txn_id, true,
    'Geofence alert triggered; station falls within pre-approved alternate route corridor for highway runs. Acknowledged.',
    NOW() - INTERVAL '9 days');

END $$;
