-- ─── Migration: Tank Capacity + GPS Distance Verification ────────────────────
--
-- 1. Add tank_capacity_l to vehicles (varies by vehicle type)
-- 2. Add gps_km to transactions (GPS-derived distance between fills)
--    Mostly matches odometer ±4%, with deliberate discrepancies on ~15% of fills
--    to simulate odometer manipulation for demo purposes.

-- ── 1. Tank capacity ──────────────────────────────────────────────────────────
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS tank_capacity_l smallint NOT NULL DEFAULT 200;

-- Seed realistic tank sizes based on odometer range (proxy for vehicle size):
-- Heavy trucks (high mileage): 300–400 L
-- Medium trucks / vans: 150–250 L
-- Smaller vehicles: 80–120 L
UPDATE vehicles SET tank_capacity_l =
  CASE
    WHEN odometer_km::numeric > 200000 THEN 350 + (ABS(hashtext(id::text)) % 51)   -- 350–400 L
    WHEN odometer_km::numeric > 100000 THEN 200 + (ABS(hashtext(id::text)) % 51)   -- 200–250 L
    WHEN odometer_km::numeric >  50000 THEN 150 + (ABS(hashtext(id::text)) % 51)   -- 150–200 L
    ELSE                                     80  + (ABS(hashtext(id::text)) % 41)   -- 80–120 L
  END;

-- ── 2. GPS km per fill interval ───────────────────────────────────────────────
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS gps_km numeric(8,1);

-- Compute odometer-derived km between consecutive fills per vehicle,
-- then generate a GPS distance that is:
--   Normal fills   (~85%): within ±4% of odometer km (GPS noise + calibration drift)
--   Understated odo (~8%): GPS > odo by 12–30% (driver hid kilometres)
--   Overstated odo  (~7%): GPS < odo by 12–25% (driver inflated kilometres)
WITH ordered_fills AS (
  SELECT
    id,
    vehicle_id,
    fueled_at,
    odometer_km::numeric AS odo,
    LAG(odometer_km::numeric) OVER (PARTITION BY vehicle_id ORDER BY fueled_at) AS prev_odo
  FROM transactions
  WHERE odometer_km IS NOT NULL
),
km_fills AS (
  SELECT
    id,
    vehicle_id,
    fueled_at,
    odo,
    prev_odo,
    CASE WHEN prev_odo IS NOT NULL AND odo > prev_odo THEN odo - prev_odo ELSE NULL END AS odo_km
  FROM ordered_fills
),
gps_calc AS (
  SELECT
    id,
    odo_km,
    CASE
      -- ~8%: GPS shows more km than odo (driver understated reading)
      WHEN ABS(hashtext(id::text || 'gps')) % 100 < 8 AND odo_km IS NOT NULL THEN
        ROUND((odo_km * (1.12 + (ABS(hashtext(id::text || 'u')) % 19)::numeric / 100.0))::numeric, 1)
      -- ~7%: GPS shows fewer km than odo (driver overstated reading)
      WHEN ABS(hashtext(id::text || 'gps')) % 100 < 15 AND odo_km IS NOT NULL THEN
        ROUND((odo_km * (0.75 + (ABS(hashtext(id::text || 'o')) % 13)::numeric / 100.0))::numeric, 1)
      -- ~85%: normal GPS noise (±4%)
      WHEN odo_km IS NOT NULL THEN
        ROUND((odo_km * (0.97 + (ABS(hashtext(id::text || 'n')) % 7)::numeric / 100.0))::numeric, 1)
      ELSE NULL
    END AS gps_km
  FROM km_fills
)
UPDATE transactions t
SET gps_km = g.gps_km
FROM gps_calc g
WHERE t.id = g.id;
