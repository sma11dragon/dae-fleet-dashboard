-- ─── Migration: Realistic Sensor Session Gaps + Suspicious Drain Spikes ──────
--
-- Replaces continuous 30-min iot_events with:
--   1. Session-based readings (engine-on windows only → chart gaps when off)
--   2. Synthetic suspicious drain spikes for ~50% of sensor-equipped vehicles
--
-- Vehicle operational pattern (MYT = UTC+8):
--   Morning run   06:00–11:59 MYT  →  UTC 22:00–03:59  (spans midnight)
--   Lunch break   12:00–13:29 MYT  →  UTC 04:00–05:29  (no readings)
--   Afternoon run 13:30–17:59 MYT  →  UTC 05:30–09:59
--   Dinner break  18:00–18:59 MYT  →  UTC 10:00–10:59  (no readings)
--   Evening run   19:00–20:59 MYT  →  UTC 11:00–12:59  (70 % of vehicles)
--   Overnight     21:00–05:59 MYT  →  UTC 13:00–21:59  (no readings, ~9 h gap)

-- ── 1. Remove the old continuous readings ─────────────────────────────────────
DELETE FROM iot_events
WHERE event_type = 'fuel_level'
  AND vehicle_id IN (SELECT id FROM vehicles WHERE has_fuel_sensor = true);

-- ── 2. Re-seed with session-aware readings ────────────────────────────────────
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
        28.0
        + 7.0 * SIN(
            EXTRACT(HOUR FROM gs.ts AT TIME ZONE 'Asia/Kuala_Lumpur') * PI() / 12.0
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
WHERE v.has_fuel_sensor = true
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

-- ── 3. Synthetic drain spikes ─────────────────────────────────────────────────
-- Targets every other vehicle (hash-based) ≈ 50 % of sensor-equipped vehicles.
-- Each targeted vehicle gets 2–3 drain events inserted at precise timestamps
-- that fall WITHIN an active session.  The 30-second offset (+30s) ensures the
-- drain reading sits immediately after a regular sawtooth reading so the API's
-- consecutive-delta logic detects the sharp drop.
--
-- Drain 1: late afternoon (UTC 09:00:30 = MYT 17:00:30)
-- Drain 2: late morning   (UTC 03:30:30 = MYT 11:30:30)
-- Drain 3: mid-afternoon  (UTC 08:00:30 = MYT 16:00:30) — 60 % of targets only

WITH drain_candidates AS (
  SELECT
    id,
    ROW_NUMBER() OVER (ORDER BY id) AS rn
  FROM vehicles
  WHERE has_fuel_sensor = true
),
drain_targets AS (
  SELECT id FROM drain_candidates WHERE rn % 2 = 0
),
drain_plan AS (
  SELECT
    dt.id AS vehicle_id,

    -- Drain 1: late afternoon, day 2–6 (determined by id hash)
    (NOW() - INTERVAL '10 days'
      + make_interval(days => (ABS(hashtext(dt.id::text)) % 5 + 2)::int)
      + INTERVAL '9 hours 0 minutes 30 seconds'
    ) AS drain_ts_1,
    -(35.0 + (ABS(hashtext(dt.id::text || 'mag1')) % 21)::numeric) AS drain_mag_1,

    -- Drain 2: late morning, day 5–7
    (NOW() - INTERVAL '10 days'
      + make_interval(days => (ABS(hashtext(dt.id::text || 'd2')) % 3 + 5)::int)
      + INTERVAL '3 hours 30 minutes 30 seconds'
    ) AS drain_ts_2,
    -(25.0 + (ABS(hashtext(dt.id::text || 'mag2')) % 20)::numeric) AS drain_mag_2,

    -- Drain 3: mid-afternoon, day 7–9 (only 60 % of targets)
    CASE WHEN ABS(hashtext(dt.id::text || 'has3')) % 10 < 6 THEN
      NOW() - INTERVAL '10 days'
      + make_interval(days => (ABS(hashtext(dt.id::text || 'd3')) % 3 + 7)::int)
      + INTERVAL '8 hours 0 minutes 30 seconds'
    END AS drain_ts_3,
    CASE WHEN ABS(hashtext(dt.id::text || 'has3')) % 10 < 6 THEN
      -(40.0 + (ABS(hashtext(dt.id::text || 'mag3')) % 16)::numeric)
    END AS drain_mag_3

  FROM drain_targets dt
)
INSERT INTO iot_events (vehicle_id, event_type, payload, source, received_at)
SELECT
  vehicle_id,
  'fuel_level',
  jsonb_build_object(
    'volume_l',
      -- Sawtooth formula at drain timestamp, minus the drain magnitude
      GREATEST(5.0, ROUND((
        175.0
        - (
            MOD(
              FLOOR(EXTRACT(EPOCH FROM (drain_ts - '2026-01-01 00:00:00+00'::timestamptz)) / 1800)::bigint,
              240
            ) * (115.0 / 240.0)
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
          175.0
          - (
              MOD(
                FLOOR(EXTRACT(EPOCH FROM (drain_ts - '2026-01-01 00:00:00+00'::timestamptz)) / 1800)::bigint,
                240
              ) * (115.0 / 240.0)
            )
          + drain_mag
        ) * 2.5
      )::numeric, 0)),
    'state', 'driving'
  ),
  'edge_gateway',
  drain_ts
FROM (
  SELECT vehicle_id, drain_ts_1 AS drain_ts, drain_mag_1 AS drain_mag
    FROM drain_plan WHERE drain_ts_1 IS NOT NULL
  UNION ALL
  SELECT vehicle_id, drain_ts_2, drain_mag_2
    FROM drain_plan WHERE drain_ts_2 IS NOT NULL
  UNION ALL
  SELECT vehicle_id, drain_ts_3, drain_mag_3
    FROM drain_plan WHERE drain_ts_3 IS NOT NULL AND drain_mag_3 IS NOT NULL
) d;
