-- Migration: IoT fuel-level events for Borneo Trans Sdn Bhd (vehicles 101–140)
-- Generates 10 days of 30-minute readings per sensor-equipped vehicle.
-- Pattern: sawtooth drop (90% → 10% of tank over 5 days), tropical diurnal temperature.

INSERT INTO iot_events (vehicle_id, event_type, payload, source, received_at)
SELECT
  v.id,
  'fuel_level',
  jsonb_build_object(
    'volume_l',
      GREATEST(
        ROUND(v.tank_capacity_l * 0.10, 1),
        ROUND((
          v.tank_capacity_l * 0.90
          - (
              MOD(
                FLOOR(EXTRACT(EPOCH FROM (gs.ts - '2026-01-01 00:00:00+00'::timestamptz)) / 1800)::bigint,
                240   -- 240 × 30 min = 120 h = 5-day sawtooth cycle
              ) * (v.tank_capacity_l * 0.80 / 240.0)
            )
          + (random() * v.tank_capacity_l * 0.08 - v.tank_capacity_l * 0.04)
        )::numeric, 1)
      ),
    'temp_c',
      ROUND((
        31.5
        + 4.5 * SIN(
            (EXTRACT(HOUR FROM gs.ts AT TIME ZONE 'Asia/Kuala_Lumpur') - 8.0) * PI() / 12.0
          )
        + random() * 1.5 - 0.75
      )::numeric, 1),
    'height_mm',
      GREATEST(
        40,
        ROUND((
          GREATEST(
            v.tank_capacity_l * 0.10,
            v.tank_capacity_l * 0.90
            - (
                MOD(
                  FLOOR(EXTRACT(EPOCH FROM (gs.ts - '2026-01-01 00:00:00+00'::timestamptz)) / 1800)::bigint,
                  240
                ) * (v.tank_capacity_l * 0.80 / 240.0)
              )
          ) / v.tank_capacity_l * 500.0
          + (random() * 20 - 10)
        )::numeric, 0)
      ),
    'state',
      CASE
        WHEN EXTRACT(HOUR FROM gs.ts AT TIME ZONE 'Asia/Kuala_Lumpur') >= 22
          OR EXTRACT(HOUR FROM gs.ts AT TIME ZONE 'Asia/Kuala_Lumpur') < 5
          THEN 'parked'
        WHEN EXTRACT(HOUR FROM gs.ts AT TIME ZONE 'Asia/Kuala_Lumpur') BETWEEN 8 AND 18
          THEN 'driving'
        ELSE 'idle'
      END
  ),
  'iot_sensor',
  gs.ts
FROM vehicles v
CROSS JOIN generate_series(
  now() - interval '10 days',
  now(),
  interval '30 minutes'
) AS gs(ts)
WHERE v.fleet_company_id = '20000000-0000-0000-0000-000000000006'
  AND v.has_fuel_sensor = true;
