-- migration_temperature_fix.sql
-- Fix: iot_events temperature formula was wrong for Malaysian tropical climate.
--
-- Old formula: 28 + 7*sin(hour * π/12)
--   → peaks at 6 AM (35°C), minimum at 6 PM (21°C) — inverted diurnal cycle
--
-- Correct formula: 30 + 5*sin((hour - 8) * π/12)
--   → minimum ~2 AM (25°C), peak ~2 PM (35°C) — realistic Malaysian pattern
--
-- Also preserves the original random noise offset from the seeded value
-- (we can't recover the original noise, so we recalculate cleanly).

UPDATE iot_events
SET payload = jsonb_set(
  payload,
  '{temp_c}',
  to_jsonb(
    ROUND((
      30.0
      + 5.0 * SIN(
          (EXTRACT(HOUR FROM received_at AT TIME ZONE 'Asia/Kuala_Lumpur') - 8.0) * PI() / 12.0
        )
      -- re-apply small noise deterministically using the row's own ctid hash
      + ((hashtext(received_at::text) % 100)::numeric / 100.0 * 2.0 - 1.0)
    )::numeric, 1)
  )
)
WHERE event_type = 'fuel_level'
  AND payload ? 'temp_c';

-- Verify
SELECT
  EXTRACT(HOUR FROM received_at AT TIME ZONE 'Asia/Kuala_Lumpur') AS kl_hour,
  ROUND(AVG((payload->>'temp_c')::numeric), 1) AS avg_temp_c,
  COUNT(*) AS readings
FROM iot_events
WHERE event_type = 'fuel_level'
GROUP BY 1
ORDER BY 1;
