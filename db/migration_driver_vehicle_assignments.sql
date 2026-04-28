-- DAE Fleet — Driver–Vehicle Assignment
-- Creates driver_vehicle_assignments table with indexes and seed data

-- ─── Table ────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS driver_vehicle_assignments (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_id        UUID NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
    vehicle_id       UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
    fleet_company_id UUID NOT NULL REFERENCES fleet_companies(id) ON DELETE CASCADE,
    is_primary       BOOLEAN NOT NULL DEFAULT false,
    valid_from       TIMESTAMPTZ NOT NULL DEFAULT now(),
    valid_until      TIMESTAMPTZ,        -- NULL = indefinite
    assigned_by      UUID REFERENCES users(id) ON DELETE SET NULL,
    notes            TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),

    -- One assignment record per driver–vehicle pair.
    -- Revoke by setting valid_until = now(); do not insert a second row.
    UNIQUE (driver_id, vehicle_id)
);

-- Fast lookup at transaction-auth time
CREATE INDEX IF NOT EXISTS idx_dva_vehicle
    ON driver_vehicle_assignments (vehicle_id, valid_from, valid_until);

CREATE INDEX IF NOT EXISTS idx_dva_driver
    ON driver_vehicle_assignments (driver_id, valid_from, valid_until);

-- ─── Seed ─────────────────────────────────────────────────────────────────────
-- KL Express (fleet 20000000-...-001): 6 drivers, 15 vehicles
-- Primary drivers mirror the existing vehicles.driver_id column.
-- Secondary assignments show many-to-many (e.g. shift sharing).
INSERT INTO driver_vehicle_assignments
    (driver_id, vehicle_id, fleet_company_id, is_primary, valid_from, valid_until, assigned_by, notes)
VALUES
  -- ── KL Express primary assignments (match existing vehicles.driver_id) ──
  -- Ahmad Faizal → WQA 1234
  ('60000000-0000-0000-0000-000000000001','70000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-000000000001', true, now() - interval '90 days', NULL,
   '30000000-0000-0000-0000-000000000003', 'Primary driver — day shift'),

  -- Ravi Shankar → WQA 2345
  ('60000000-0000-0000-0000-000000000002','70000000-0000-0000-0000-000000000002',
   '20000000-0000-0000-0000-000000000001', true, now() - interval '90 days', NULL,
   '30000000-0000-0000-0000-000000000003', 'Primary driver — day shift'),

  -- Chong Kok Wei → WQA 5678
  ('60000000-0000-0000-0000-000000000003','70000000-0000-0000-0000-000000000005',
   '20000000-0000-0000-0000-000000000001', true, now() - interval '60 days', NULL,
   '30000000-0000-0000-0000-000000000003', 'Primary driver'),

  -- Suresh Kumar → WQA 6789
  ('60000000-0000-0000-0000-000000000005','70000000-0000-0000-0000-000000000006',
   '20000000-0000-0000-0000-000000000001', true, now() - interval '60 days', NULL,
   '30000000-0000-0000-0000-000000000003', 'Primary driver'),

  -- Tan Beng Huat → WQA 8901
  ('60000000-0000-0000-0000-000000000006','70000000-0000-0000-0000-000000000008',
   '20000000-0000-0000-0000-000000000001', true, now() - interval '45 days', NULL,
   '30000000-0000-0000-0000-000000000003', 'Primary driver'),

  -- ── KL Express cross-assignments (shift sharing) ──
  -- Ravi Shankar is secondary on WQA 1234 (night shift cover for Ahmad Faizal)
  ('60000000-0000-0000-0000-000000000002','70000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-000000000001', false, now() - interval '30 days', NULL,
   '30000000-0000-0000-0000-000000000003', 'Night shift cover'),

  -- Ahmad Faizal is secondary on WQA 5678 (weekend backup)
  ('60000000-0000-0000-0000-000000000001','70000000-0000-0000-0000-000000000005',
   '20000000-0000-0000-0000-000000000001', false, now() - interval '14 days', NULL,
   '30000000-0000-0000-0000-000000000003', 'Weekend backup cover'),

  -- Suresh Kumar also covers WQA 8901 (Tan Beng Huat leave cover)
  ('60000000-0000-0000-0000-000000000005','70000000-0000-0000-0000-000000000008',
   '20000000-0000-0000-0000-000000000001', false, now() - interval '7 days', NULL,
   '30000000-0000-0000-0000-000000000003', 'Annual leave cover'),

  -- ── MegaTrans primary assignments (fleet 002) ──
  -- Ismail Hashim → VFA 1001
  ('60000000-0000-0000-0000-000000000007','70000000-0000-0000-0000-000000000016',
   '20000000-0000-0000-0000-000000000002', true, now() - interval '120 days', NULL,
   '30000000-0000-0000-0000-000000000004', 'Primary driver'),

  -- Lee Chin Hong → VFA 1002
  ('60000000-0000-0000-0000-000000000008','70000000-0000-0000-0000-000000000017',
   '20000000-0000-0000-0000-000000000002', true, now() - interval '120 days', NULL,
   '30000000-0000-0000-0000-000000000004', 'Primary driver'),

  -- Rajendran Pillai → VFA 1004
  ('60000000-0000-0000-0000-000000000009','70000000-0000-0000-0000-000000000019',
   '20000000-0000-0000-0000-000000000002', true, now() - interval '90 days', NULL,
   '30000000-0000-0000-0000-000000000004', 'Primary driver'),

  -- Halim Ramli → VFA 1005
  ('60000000-0000-0000-0000-000000000010','70000000-0000-0000-0000-000000000020',
   '20000000-0000-0000-0000-000000000002', true, now() - interval '90 days', NULL,
   '30000000-0000-0000-0000-000000000004', 'Primary driver'),

  -- ── MegaTrans cross-assignments ──
  -- Lee Chin Hong covers VFA 1001 (Ismail Hashim sick leave, now expired)
  ('60000000-0000-0000-0000-000000000008','70000000-0000-0000-0000-000000000016',
   '20000000-0000-0000-0000-000000000002', false,
   now() - interval '20 days', now() - interval '10 days',
   '30000000-0000-0000-0000-000000000004', 'Sick leave cover — expired'),

  -- Halim Ramli secondary on VFA 1004
  ('60000000-0000-0000-0000-000000000010','70000000-0000-0000-0000-000000000019',
   '20000000-0000-0000-0000-000000000002', false, now() - interval '30 days', NULL,
   '30000000-0000-0000-0000-000000000004', 'Night shift secondment'),

  -- ── Rapid Courier primary assignments (fleet 003) ──
  -- Muthu Krishnan → BNC 3001
  ('60000000-0000-0000-0000-000000000012','70000000-0000-0000-0000-000000000031',
   '20000000-0000-0000-0000-000000000003', true, now() - interval '60 days', NULL,
   '30000000-0000-0000-0000-000000000005', 'Primary driver'),

  -- Fazrul Nizam → BNC 3002
  ('60000000-0000-0000-0000-000000000013','70000000-0000-0000-0000-000000000032',
   '20000000-0000-0000-0000-000000000003', true, now() - interval '60 days', NULL,
   '30000000-0000-0000-0000-000000000005', 'Primary driver'),

  -- Loke Swee Lin → BNC 3004
  ('60000000-0000-0000-0000-000000000014','70000000-0000-0000-0000-000000000034',
   '20000000-0000-0000-0000-000000000003', true, now() - interval '45 days', NULL,
   '30000000-0000-0000-0000-000000000005', 'Primary driver'),

  -- Daud Jalaluddin → BNC 3006
  ('60000000-0000-0000-0000-000000000015','70000000-0000-0000-0000-000000000036',
   '20000000-0000-0000-0000-000000000003', true, now() - interval '45 days', NULL,
   '30000000-0000-0000-0000-000000000005', 'Primary driver'),

  -- ── Rapid Courier cross-assignments ──
  -- Fazrul Nizam secondary on BNC 3001
  ('60000000-0000-0000-0000-000000000013','70000000-0000-0000-0000-000000000031',
   '20000000-0000-0000-0000-000000000003', false, now() - interval '14 days', NULL,
   '30000000-0000-0000-0000-000000000005', 'Afternoon shift cover')
ON CONFLICT (driver_id, vehicle_id) DO NOTHING;
