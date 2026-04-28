-- Migration: Backfill gps_km for Borneo Trans and new KL Express transactions.
-- GPS km ≈ odometer km ± small noise (realistic cross-check data).
-- ~80 % of vehicles: GPS within ±5 % of odometer (clean).
-- ~20 % of vehicles: GPS 12–18 % under (odometer inflated / suspicious).

WITH ranked AS (
  SELECT
    t.id,
    t.vehicle_id,
    t.odometer_km::numeric AS odo,
    LAG(t.odometer_km::numeric) OVER (
      PARTITION BY t.vehicle_id ORDER BY t.fueled_at ASC
    ) AS prev_odo,
    ABS(hashtext(v.id::text)) % 10 AS vehicle_hash
  FROM transactions t
  JOIN vehicles v ON t.vehicle_id = v.id
  WHERE t.gps_km IS NULL
    AND v.fleet_company_id IN (
      '20000000-0000-0000-0000-000000000006',  -- Borneo Trans
      '20000000-0000-0000-0000-000000000001'   -- KL Express (new txns only)
    )
)
UPDATE transactions t
SET gps_km = ROUND(
  (r.odo - r.prev_odo) * (
    CASE
      -- ~20 % of vehicles: suspicious 12–18 % shortfall in GPS
      WHEN r.vehicle_hash < 2
        THEN 0.82 + (ABS(hashtext(r.id::text)) % 7) * 0.01   -- 0.82–0.88
      -- remaining 80 %: GPS within ±5 % of odo
      ELSE
        0.97 + (ABS(hashtext(r.id::text)) % 9) * 0.01        -- 0.97–1.05
    END
  ), 1
)
FROM ranked r
WHERE t.id = r.id
  AND r.prev_odo IS NOT NULL
  AND r.odo > r.prev_odo;
