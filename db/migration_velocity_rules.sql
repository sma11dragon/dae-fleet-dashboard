-- DAE Fleet — Velocity Rules Engine
-- Creates velocity_rules + velocity_rule_log tables with indexes and seed data

-- ─── velocity_rules ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS velocity_rules (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    fleet_company_id UUID NOT NULL REFERENCES fleet_companies(id) ON DELETE CASCADE,
    name             VARCHAR(200) NOT NULL,
    description      TEXT,
    rule_type        VARCHAR(20) NOT NULL CHECK (rule_type IN ('preset', 'custom', 'ai_generated')),
    preset_key       VARCHAR(100),
    scope            VARCHAR(30) NOT NULL
                     CHECK (scope IN ('fleet', 'vehicle', 'driver', 'driver_vehicle_pair')),
    target_driver_ids  UUID[],
    target_vehicle_ids UUID[],
    conditions       JSONB NOT NULL,
    action           VARCHAR(30) NOT NULL
                     CHECK (action IN ('DENY', 'WARN', 'REQUIRE_APPROVAL', 'NOTIFY')),
    priority         INTEGER NOT NULL DEFAULT 100,
    is_active        BOOLEAN NOT NULL DEFAULT true,
    is_archived      BOOLEAN NOT NULL DEFAULT false,
    effective_from   TIMESTAMPTZ NOT NULL DEFAULT now(),
    effective_until  TIMESTAMPTZ,
    created_by       UUID REFERENCES users(id) ON DELETE SET NULL,
    last_modified_by UUID REFERENCES users(id) ON DELETE SET NULL,
    ai_prompt        TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vr_fleet_active
    ON velocity_rules (fleet_company_id, is_active, effective_from);

CREATE INDEX IF NOT EXISTS idx_vr_scope
    ON velocity_rules (scope, fleet_company_id);

-- ─── velocity_rule_log ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS velocity_rule_log (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id   UUID,
    driver_id        UUID REFERENCES drivers(id) ON DELETE SET NULL,
    vehicle_id       UUID REFERENCES vehicles(id) ON DELETE SET NULL,
    station_id       UUID REFERENCES stations(id) ON DELETE SET NULL,
    rule_id          UUID REFERENCES velocity_rules(id) ON DELETE SET NULL,
    evaluated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    result           VARCHAR(20) NOT NULL CHECK (result IN ('PASS', 'DENY', 'WARN', 'PENDING_APPROVAL')),
    context_snapshot JSONB
);

CREATE INDEX IF NOT EXISTS idx_vrl_rule_id
    ON velocity_rule_log (rule_id, evaluated_at DESC);

CREATE INDEX IF NOT EXISTS idx_vrl_driver_id
    ON velocity_rule_log (driver_id, evaluated_at DESC);

-- ─── Seed — KL Express fleet-wide rules ──────────────────────────────────────
-- fleet_company_id: 20000000-0000-0000-0000-000000000001
-- created_by:       30000000-0000-0000-0000-000000000003  (KL Express fleet admin)

INSERT INTO velocity_rules
    (id, fleet_company_id, name, description, rule_type, preset_key, scope,
     conditions, action, priority, is_active, created_by)
VALUES

  -- 1. No fueling 23:00–05:00
  ('a0000000-0000-0000-0000-000000000001',
   '20000000-0000-0000-0000-000000000001',
   'No Late-Night Fueling',
   'Deny all fueling between 23:00 and 05:00 to prevent unauthorized off-hours use.',
   'preset', 'time_window', 'fleet',
   '{"operator":"AND","conditions":[{"field":"time_of_day","operator":"BETWEEN","value":["23:00","05:00"]}]}',
   'DENY', 10, true,
   '30000000-0000-0000-0000-000000000003'),

  -- 2. Max 3 fueling transactions per day
  ('a0000000-0000-0000-0000-000000000002',
   '20000000-0000-0000-0000-000000000001',
   'Daily Transaction Limit (3)',
   'Block any driver who has already completed 3 fueling events today.',
   'preset', 'daily_txn_count', 'fleet',
   '{"operator":"AND","conditions":[{"field":"txn_count_today","operator":"GTE","value":3}]}',
   'DENY', 20, true,
   '30000000-0000-0000-0000-000000000003'),

  -- 3. Diesel only
  ('a0000000-0000-0000-0000-000000000003',
   '20000000-0000-0000-0000-000000000001',
   'Diesel Only',
   'Only Diesel fuel is permitted across the entire fleet.',
   'preset', 'fuel_type_whitelist', 'fleet',
   '{"operator":"AND","conditions":[{"field":"fuel_type","operator":"NOT_IN","value":["DIESEL"]}]}',
   'DENY', 30, true,
   '30000000-0000-0000-0000-000000000003'),

  -- 4. Max RM 200 per transaction
  ('a0000000-0000-0000-0000-000000000004',
   '20000000-0000-0000-0000-000000000001',
   'Max RM 200 per Transaction',
   'Single fueling event may not exceed RM 200.',
   'preset', 'per_txn_cap', 'fleet',
   '{"operator":"AND","conditions":[{"field":"txn_amount","operator":"GT","value":200}]}',
   'DENY', 40, true,
   '30000000-0000-0000-0000-000000000003')

ON CONFLICT (id) DO NOTHING;
