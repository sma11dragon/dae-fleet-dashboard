-- Migration: Replace continuous Borneo Trans IoT readings with session-gap readings.
-- Mirrors the engine-session pattern from migration_drain_events.sql:
--   Morning run   MYT 06:00–11:59 = UTC 22:00–03:59
--   Lunch break   MYT 12:00–13:29 (no readings)
--   Afternoon run MYT 13:30–17:59 = UTC 05:30–09:59
--   Dinner break  MYT 18:00–18:59 (no readings)
--   Evening run   MYT 19:00–20:59 = UTC 11:00–12:59  (70 % of vehicles)
--   Overnight     MYT 21:00–05:59 (no readings, ~9 h gap)
--
-- Volume formula scaled to each vehicle's tank_capacity_l:
--   max  = tank_capacity * 0.90
--   min  = tank_capacity * 0.10
--   drop = tank_capacity * 0.80  over 240 half-hour steps (5-day sawtooth)

-- ── 1. Remove continuous readings for Borneo Trans only ───────────────────────
DELETE FROM iot_events
WHERE event_type = 'fuel_level'
  AND vehicle_id IN (
    SELECT id FROM vehicles
    WHERE fleet_company_id = '20000000-0000-0000-0000-000000000006'
      AND has_fuel_sensor = true
  );

-- ── 2. Re-seed with session-aware readings ────────────────────────────────────
INSERT INTO iot_events (vehicle_id, event_type, payload, source, received_at)
SELECT
  v.id AS vehicle_id,
  'fuel_level' AS event_type,
  jsonb_build_object(
    'volume_l',
      GREATEST(
        ROUND(v.tank_capacity_l * 0.10, 1),
        ROUND((
          v.tank_capacity_l * 0.90
          - (
              MOD(
                FLOOR(EXTRACT(EPOCH FROM (gs.ts - '2026-01-01 00:00:00+00'::timestamptz)) / 1800)::bigint,
                240
              ) * (v.tank_capacity_l * 0.80 / 240.0)
            )
          + (random() * v.tank_capacity_l * 0.08 - v.tank_capacity_l * 0.04)
        )::numeric, 1)
      ),
    'temp_c',
      ROUND((
        28.0
        + 7.0 * SIN(
            EXTRACT(HOUR FROM gs.ts AT TIME ZONE 'Asia/Kuala_Lumpur') * PI() / 12.0
          )
        + random() * 2 - 1
      )::numeric, 1),
    'height_mm',
      GREATEST(
        30,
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
          + (random() * 12 - 6)
        )::numeric, 0)
      ),
    'state',
      CASE
        WHEN MOD(FLOOR(EXTRACT(EPOCH FROM gs.ts) / 1800)::bigint, 6) = 0 THEN 'idle'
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
WHERE v.fleet_company_id = '20000000-0000-0000-0000-000000000006'
  AND v.has_fuel_sensor = true
  AND (
    -- Morning session: MYT 06:00–11:59 = UTC 22:00–03:59
    EXTRACT(HOUR FROM gs.ts AT TIME ZONE 'UTC') IN (22, 23, 0, 1, 2, 3)
    -- Afternoon session: MYT 13:30–17:59 = UTC 05:30–09:59
    OR (EXTRACT(HOUR FROM gs.ts AT TIME ZONE 'UTC') = 5
        AND EXTRACT(MINUTE FROM gs.ts AT TIME ZONE 'UTC') >= 30)
    OR EXTRACT(HOUR FROM gs.ts AT TIME ZONE 'UTC') IN (6, 7, 8, 9)
    -- Evening session: MYT 19:00–20:59 = UTC 11:00–12:59 (70 % of vehicles)
    OR (
      EXTRACT(HOUR FROM gs.ts AT TIME ZONE 'UTC') IN (11, 12)
      AND ABS(hashtext(v.id::text)) % 10 < 7
    )
  );

-- ── 3. Synthetic drain spikes for ~50 % of Borneo Trans sensor vehicles ───────
WITH drain_candidates AS (
  SELECT
    id,
    tank_capacity_l,
    ROW_NUMBER() OVER (ORDER BY id) AS rn
  FROM vehicles
  WHERE fleet_company_id = '20000000-0000-0000-0000-000000000006'
    AND has_fuel_sensor = true
),
drain_targets AS (
  SELECT id, tank_capacity_l FROM drain_candidates WHERE rn % 2 = 0
),
drain_plan AS (
  SELECT
    dt.id AS vehicle_id,
    dt.tank_capacity_l,

    -- Drain 1: late afternoon (UTC 09:00:30 = MYT 17:00:30)
    (NOW() - INTERVAL '10 days'
      + make_interval(days => (ABS(hashtext(dt.id::text)) % 5 + 2)::int)
      + INTERVAL '9 hours 0 minutes 30 seconds'
    ) AS drain_ts_1,
    -(dt.tank_capacity_l * 0.30 + (ABS(hashtext(dt.id::text || 'mag1')) % 10)::numeric) AS drain_mag_1,

    -- Drain 2: late morning (UTC 03:30:30 = MYT 11:30:30)
    (NOW() - INTERVAL '10 days'
      + make_interval(days => (ABS(hashtext(dt.id::text || 'd2')) % 3 + 5)::int)
      + INTERVAL '3 hours 30 minutes 30 seconds'
    ) AS drain_ts_2,
    -(dt.tank_capacity_l * 0.22 + (ABS(hashtext(dt.id::text || 'mag2')) % 10)::numeric) AS drain_mag_2,

    -- Drain 3: mid-afternoon (UTC 08:00:30 = MYT 16:00:30) — 60 % of targets
    CASE WHEN ABS(hashtext(dt.id::text || 'has3')) % 10 < 6 THEN
      NOW() - INTERVAL '10 days'
      + make_interval(days => (ABS(hashtext(dt.id::text || 'd3')) % 3 + 7)::int)
      + INTERVAL '8 hours 0 minutes 30 seconds'
    END AS drain_ts_3,
    CASE WHEN ABS(hashtext(dt.id::text || 'has3')) % 10 < 6 THEN
      -(dt.tank_capacity_l * 0.35 + (ABS(hashtext(dt.id::text || 'mag3')) % 10)::numeric)
    END AS drain_mag_3

  FROM drain_targets dt
)
INSERT INTO iot_events (vehicle_id, event_type, payload, source, received_at)
SELECT
  vehicle_id,
  'fuel_level',
  jsonb_build_object(
    'volume_l',
      GREATEST(5.0, ROUND((
        tank_capacity_l * 0.90
        - (
            MOD(
              FLOOR(EXTRACT(EPOCH FROM (drain_ts - '2026-01-01 00:00:00+00'::timestamptz)) / 1800)::bigint,
              240
            ) * (tank_capacity_l * 0.80 / 240.0)
          )
        + drain_mag
      )::numeric, 1)),
    'temp_c',
      ROUND((
        28.0
        + 7.0 * SIN(
            EXTRACT(HOUR FROM drain_ts AT TIME ZONE 'Asia/Kuala_Lumpur') * PI() / 12.0
          )
        + 1.5
      )::numeric, 1),
    'height_mm',
      GREATEST(10, ROUND((
        GREATEST(5.0,
          tank_capacity_l * 0.90
          - (
              MOD(
                FLOOR(EXTRACT(EPOCH FROM (drain_ts - '2026-01-01 00:00:00+00'::timestamptz)) / 1800)::bigint,
                240
              ) * (tank_capacity_l * 0.80 / 240.0)
            )
          + drain_mag
        ) / tank_capacity_l * 500.0
      )::numeric, 0)),
    'state', 'driving'
  ),
  'edge_gateway',
  drain_ts
FROM (
  SELECT vehicle_id, tank_capacity_l, drain_ts_1 AS drain_ts, drain_mag_1 AS drain_mag
    FROM drain_plan WHERE drain_ts_1 IS NOT NULL
  UNION ALL
  SELECT vehicle_id, tank_capacity_l, drain_ts_2, drain_mag_2
    FROM drain_plan WHERE drain_ts_2 IS NOT NULL
  UNION ALL
  SELECT vehicle_id, tank_capacity_l, drain_ts_3, drain_mag_3
    FROM drain_plan WHERE drain_ts_3 IS NOT NULL AND drain_mag_3 IS NOT NULL
) d;
