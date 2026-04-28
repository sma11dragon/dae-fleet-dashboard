-- ─── Migration: Fix drain continuity ─────────────────────────────────────────
--
-- Problem: after a synthetic drain spike, the next sawtooth reading snaps back
-- to the pre-drain level because the formula has no memory of the drain.
-- This makes it look like someone drained AND immediately refilled — unrealistic.
--
-- Fix: for every drain event (delta < -20L vs previous reading, within-session gap),
-- apply that same negative delta to all subsequent readings within 12 hours so the
-- chart line continues declining from the drained level.
--
-- Drain spike readings are excluded from the update by their fractional-seconds
-- fingerprint: they were inserted as NOW() + INTERVAL '... 30 seconds', giving
-- a seconds component of approximately (floor(NOW_secs) + 30) mod 60, which
-- differs from regular generate_series readings (which inherit NOW()'s fractional
-- seconds unchanged). We identify them by checking for a large delta AND a gap
-- to the NEXT reading that is also large (they sit isolated between normal readings).
-- Simpler: just exclude readings that themselves have a delta < -20 from their
-- predecessor (i.e., are also drain spikes) — those already have the right value.

WITH ordered_readings AS (
  SELECT
    vehicle_id,
    received_at,
    (payload->>'volume_l')::numeric                                       AS vol,
    LAG((payload->>'volume_l')::numeric)
      OVER (PARTITION BY vehicle_id ORDER BY received_at)                 AS prev_vol,
    LAG(received_at)
      OVER (PARTITION BY vehicle_id ORDER BY received_at)                 AS prev_ts
  FROM iot_events
  WHERE event_type = 'fuel_level'
),
drain_events AS (
  -- A drain: sharp drop (< -20L) that happens within the same active session (gap < 1h).
  -- The short gap distinguishes a real drain-spike from an overnight level difference.
  SELECT
    vehicle_id,
    received_at   AS drain_ts,
    vol - prev_vol AS drain_delta      -- negative number, e.g. -45
  FROM ordered_readings
  WHERE vol - prev_vol < -20
    AND prev_ts IS NOT NULL
    AND EXTRACT(EPOCH FROM (received_at - prev_ts)) < 3600
),
-- Identify readings that are themselves drain spikes (so we don't offset them twice).
-- They also have a large negative delta from their predecessor within the same session.
drain_spike_timestamps AS (
  SELECT vehicle_id, drain_ts AS ts FROM drain_events
)
UPDATE iot_events t
SET payload = jsonb_set(
  t.payload,
  '{volume_l}',
  to_jsonb(GREATEST(5.0, ROUND(
    (t.payload->>'volume_l')::numeric + de.drain_delta
  , 1)))
)
FROM drain_events de
WHERE t.vehicle_id   = de.vehicle_id
  AND t.event_type   = 'fuel_level'
  AND t.received_at  > de.drain_ts
  AND t.received_at <= de.drain_ts + INTERVAL '12 hours'
  -- Skip readings that are themselves drain spikes (already at the correct low value)
  AND NOT EXISTS (
    SELECT 1 FROM drain_spike_timestamps dst
    WHERE dst.vehicle_id = t.vehicle_id
      AND dst.ts = t.received_at
  );
