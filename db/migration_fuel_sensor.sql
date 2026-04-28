-- ─── Migration: Fuel Level Sensor Data ───────────────────────────────────────
-- Adds has_fuel_sensor flag to vehicles, marks ~60% of each fleet's active
-- vehicles as sensor-equipped, and seeds 10 days of iot_events readings.

-- 1. Add column
ALTER TABLE vehicles ADD COLUMN IF NOT EXISTS has_fuel_sensor BOOLEAN NOT NULL DEFAULT false;

-- 2. Mark ~60% of non-offline vehicles per fleet as sensor-equipped
WITH fleet_vehicles AS (
  SELECT
    id,
    ROW_NUMBER() OVER (PARTITION BY fleet_company_id ORDER BY id) AS rn,
    CEIL(COUNT(*) OVER (PARTITION BY fleet_company_id) * 0.6)::int AS target
  FROM vehicles
  WHERE status != 'offline'
)
UPDATE vehicles
SET has_fuel_sensor = true
WHERE id IN (
  SELECT id FROM fleet_vehicles WHERE rn <= target
);

-- 3. Seed iot_events with fuel_level readings for sensor-equipped vehicles.
--    Pattern: 5-day sawtooth (175L → 60L → refill back to 175L), with:
--      - ±4L random noise per reading
--      - Temperature follows diurnal cycle (cooler at night, ~35°C midday)
--      - State: parked at night, idle/driving during day
INSERT INTO iot_events (vehicle_id, event_type, payload, source, received_at)
SELECT
  v.id AS vehicle_id,
  'fuel_level' AS event_type,
  jsonb_build_object(
    'volume_l',
      GREATEST(10.0, ROUND((
        175.0
        - (
            MOD(
              FLOOR(EXTRACT(EPOCH FROM (gs.ts - '2026-01-01 00:00:00+00'::timestamptz)) / 1800)::bigint,
              240
            ) * (115.0 / 240.0)
          )
        + (random() * 8 - 4)
      )::numeric, 1)),
    'temp_c',
      ROUND((
        30.0
        + 5.0 * SIN(
            (EXTRACT(HOUR FROM gs.ts AT TIME ZONE 'Asia/Kuala_Lumpur') - 8.0) * PI() / 12.0
          )
        + random() * 2 - 1
      )::numeric, 1),
    'height_mm',
      ROUND((
        GREATEST(30.0,
          480.0
          - (
              MOD(
                FLOOR(EXTRACT(EPOCH FROM (gs.ts - '2026-01-01 00:00:00+00'::timestamptz)) / 1800)::bigint,
                240
              ) * (300.0 / 240.0)
            )
          + (random() * 12 - 6)
        )
      )::numeric, 0),
    'state',
      CASE
        WHEN EXTRACT(HOUR FROM gs.ts AT TIME ZONE 'Asia/Kuala_Lumpur') BETWEEN 0 AND 5  THEN 'parked'
        WHEN EXTRACT(HOUR FROM gs.ts AT TIME ZONE 'Asia/Kuala_Lumpur') BETWEEN 22 AND 23 THEN 'parked'
        WHEN MOD(FLOOR(EXTRACT(EPOCH FROM gs.ts) / 1800)::bigint, 6) = 0               THEN 'idle'
        ELSE 'driving'
      END
  ),
  'edge_gateway',
  gs.ts
FROM vehicles v
CROSS JOIN LATERAL generate_series(
  NOW() - INTERVAL '10 days',
  NOW(),
  INTERVAL '30 minutes'
) AS gs(ts)
WHERE v.has_fuel_sensor = true;

-- 4. Index to speed up sensor reads per vehicle
CREATE INDEX IF NOT EXISTS idx_iot_events_fuel_level
  ON iot_events(vehicle_id, received_at DESC)
  WHERE event_type = 'fuel_level';
