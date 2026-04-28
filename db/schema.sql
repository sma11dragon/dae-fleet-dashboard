-- DAE Fleet Dashboard — Database Schema
-- PostgreSQL 15+

-- ─── Extensions ───────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── Enums ────────────────────────────────────────────────────────────────────
CREATE TYPE company_type        AS ENUM ('fuel_company', 'fleet_company');
CREATE TYPE company_status      AS ENUM ('active', 'suspended', 'pending');
CREATE TYPE user_role           AS ENUM ('SUPER_ADMIN', 'COMPANY_ADMIN', 'FLEET_ADMIN', 'FLEET_MANAGER', 'DRIVER');
CREATE TYPE vehicle_status      AS ENUM ('active', 'idle', 'maintenance', 'offline');
CREATE TYPE driver_status       AS ENUM ('active', 'inactive', 'suspended');
CREATE TYPE transaction_status  AS ENUM ('approved', 'pending', 'declined', 'flagged');
CREATE TYPE fuel_type           AS ENUM ('RON95', 'RON97', 'DIESEL', 'DIESEL_B10', 'EV');
CREATE TYPE payment_method      AS ENUM ('wallet', 'card', 'fpx', 'duitnow');
CREATE TYPE ledger_type         AS ENUM ('topup', 'debit', 'refund', 'adjustment');
CREATE TYPE subsidy_status      AS ENUM ('eligible', 'claimed', 'rejected', 'pending');
CREATE TYPE alert_severity      AS ENUM ('info', 'warning', 'critical');
CREATE TYPE integration_status  AS ENUM ('success', 'failed', 'pending', 'skipped');

-- ─── Core: Companies ──────────────────────────────────────────────────────────
CREATE TABLE companies (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name            TEXT NOT NULL,
  type            company_type NOT NULL,
  status          company_status NOT NULL DEFAULT 'active',
  registration_no TEXT,
  address         TEXT,
  phone           TEXT,
  email           TEXT,
  -- White-label branding (JSONB — keys: primaryColor, accentColor, bgColor, logoUrl, fontFamily, companyName)
  branding        JSONB NOT NULL DEFAULT '{}',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Core: Fleet Companies (linked to a fuel company) ─────────────────────────
CREATE TABLE fleet_companies (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  fuel_company_id   UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name              TEXT NOT NULL,
  status            company_status NOT NULL DEFAULT 'active',
  registration_no   TEXT,
  address           TEXT,
  phone             TEXT,
  email             TEXT,
  credit_limit_myr  NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Core: Users ──────────────────────────────────────────────────────────────
CREATE TABLE users (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email             TEXT NOT NULL UNIQUE,
  password_hash     TEXT NOT NULL,
  full_name         TEXT NOT NULL,
  role              user_role NOT NULL,
  -- At most one of these is set, depending on role
  company_id        UUID REFERENCES companies(id) ON DELETE SET NULL,       -- COMPANY_ADMIN
  fleet_company_id  UUID REFERENCES fleet_companies(id) ON DELETE SET NULL, -- FLEET_ADMIN / FLEET_MANAGER
  phone             TEXT,
  is_active         BOOLEAN NOT NULL DEFAULT true,
  last_login_at     TIMESTAMPTZ,
  invite_token      TEXT UNIQUE,
  invite_expires_at TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Core: Vehicles ───────────────────────────────────────────────────────────
CREATE TABLE vehicles (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  fleet_company_id  UUID NOT NULL REFERENCES fleet_companies(id) ON DELETE CASCADE,
  plate             TEXT NOT NULL,
  make              TEXT NOT NULL,
  model             TEXT NOT NULL,
  year              SMALLINT NOT NULL,
  fuel_type         fuel_type NOT NULL DEFAULT 'RON95',
  status            vehicle_status NOT NULL DEFAULT 'idle',
  odometer_km       NUMERIC(10,1) NOT NULL DEFAULT 0,
  fuel_level_pct    SMALLINT CHECK (fuel_level_pct BETWEEN 0 AND 100),
  -- GPS
  last_lat          NUMERIC(10,7),
  last_lng          NUMERIC(10,7),
  last_gps_at       TIMESTAMPTZ,
  -- Assigned driver
  driver_id         UUID,  -- FK added below after drivers table
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (fleet_company_id, plate)
);

-- ─── Core: Drivers ────────────────────────────────────────────────────────────
CREATE TABLE drivers (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  fleet_company_id    UUID NOT NULL REFERENCES fleet_companies(id) ON DELETE CASCADE,
  user_id             UUID REFERENCES users(id) ON DELETE SET NULL,
  full_name           TEXT NOT NULL,
  ic_number           TEXT NOT NULL,
  phone               TEXT NOT NULL,
  email               TEXT,
  license_no          TEXT,
  license_expiry      DATE,
  status              driver_status NOT NULL DEFAULT 'active',
  daily_limit_myr     NUMERIC(8,2) NOT NULL DEFAULT 200,
  daily_limit_liters  NUMERIC(6,2) NOT NULL DEFAULT 60,
  allowed_fuel_types  fuel_type[] NOT NULL DEFAULT ARRAY['RON95'::fuel_type],
  benchmark_score     SMALLINT CHECK (benchmark_score BETWEEN 0 AND 100),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Back-reference from vehicles to drivers
ALTER TABLE vehicles ADD CONSTRAINT fk_vehicle_driver
  FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE SET NULL;

-- ─── Core: Fuel Stations ──────────────────────────────────────────────────────
CREATE TABLE stations (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_id      UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  address         TEXT,
  lat             NUMERIC(10,7),
  lng             NUMERIC(10,7),
  is_active       BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Core: Policies ───────────────────────────────────────────────────────────
CREATE TABLE policies (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  fleet_company_id      UUID NOT NULL REFERENCES fleet_companies(id) ON DELETE CASCADE,
  name                  TEXT NOT NULL,
  allowed_fuel_types    fuel_type[] NOT NULL DEFAULT ARRAY['RON95'::fuel_type],
  daily_limit_myr       NUMERIC(8,2),
  daily_limit_liters    NUMERIC(6,2),
  monthly_limit_myr     NUMERIC(10,2),
  allowed_hours_start   TIME,
  allowed_hours_end     TIME,
  geofence_radius_km    NUMERIC(6,2),
  geofence_lat          NUMERIC(10,7),
  geofence_lng          NUMERIC(10,7),
  is_active             BOOLEAN NOT NULL DEFAULT true,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Core: Transactions ───────────────────────────────────────────────────────
CREATE TABLE transactions (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  fleet_company_id    UUID NOT NULL REFERENCES fleet_companies(id),
  vehicle_id          UUID NOT NULL REFERENCES vehicles(id),
  driver_id           UUID NOT NULL REFERENCES drivers(id),
  station_id          UUID REFERENCES stations(id),
  fuel_type           fuel_type NOT NULL,
  liters              NUMERIC(8,3) NOT NULL,
  unit_price_myr      NUMERIC(6,4) NOT NULL,
  total_myr           NUMERIC(10,2) NOT NULL,
  odometer_km         NUMERIC(10,1),
  payment_method      payment_method NOT NULL DEFAULT 'wallet',
  status              transaction_status NOT NULL DEFAULT 'approved',
  -- Level III data
  nozzle_id           TEXT,
  dispenser_id        TEXT,
  receipt_no          TEXT,
  -- Subsidy
  subsidy_eligible    BOOLEAN NOT NULL DEFAULT false,
  subsidy_amount_myr  NUMERIC(8,2),
  subsidy_status      subsidy_status,
  -- AI flags
  is_anomaly          BOOLEAN NOT NULL DEFAULT false,
  anomaly_reason      TEXT,
  -- Timestamps
  fueled_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Moat 1: Wallet ───────────────────────────────────────────────────────────
CREATE TABLE wallet_accounts (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  fleet_company_id    UUID NOT NULL UNIQUE REFERENCES fleet_companies(id) ON DELETE CASCADE,
  balance_myr         NUMERIC(12,2) NOT NULL DEFAULT 0,
  credit_limit_myr    NUMERIC(12,2) NOT NULL DEFAULT 0,
  low_balance_alert   NUMERIC(10,2) NOT NULL DEFAULT 500,
  last_topup_at       TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE wallet_ledger (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  wallet_id           UUID NOT NULL REFERENCES wallet_accounts(id) ON DELETE CASCADE,
  transaction_id      UUID REFERENCES transactions(id) ON DELETE SET NULL,
  type                ledger_type NOT NULL,
  amount_myr          NUMERIC(10,2) NOT NULL,
  balance_after_myr   NUMERIC(12,2) NOT NULL,
  reference           TEXT,
  note                TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Moat 2: Subsidy Intelligence ─────────────────────────────────────────────
CREATE TABLE subsidy_claims (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  fleet_company_id    UUID NOT NULL REFERENCES fleet_companies(id),
  vehicle_id          UUID NOT NULL REFERENCES vehicles(id),
  driver_id           UUID NOT NULL REFERENCES drivers(id),
  transaction_id      UUID NOT NULL UNIQUE REFERENCES transactions(id),
  fuel_type           fuel_type NOT NULL,
  liters_claimed      NUMERIC(8,3) NOT NULL,
  subsidy_rate_myr    NUMERIC(6,4) NOT NULL,
  amount_myr          NUMERIC(8,2) NOT NULL,
  status              subsidy_status NOT NULL DEFAULT 'pending',
  kpdn_ref            TEXT,
  submitted_at        TIMESTAMPTZ,
  approved_at         TIMESTAMPTZ,
  rejected_reason     TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE subsidy_api_log (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  claim_id    UUID REFERENCES subsidy_claims(id) ON DELETE SET NULL,
  endpoint    TEXT NOT NULL,
  method      TEXT NOT NULL,
  request     JSONB,
  response    JSONB,
  status_code SMALLINT,
  duration_ms INTEGER,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Moat 3: Benchmark Snapshots ──────────────────────────────────────────────
CREATE TABLE benchmark_snapshots (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  fleet_company_id      UUID NOT NULL REFERENCES fleet_companies(id) ON DELETE CASCADE,
  snapshot_date         DATE NOT NULL,
  score                 SMALLINT NOT NULL CHECK (score BETWEEN 0 AND 100),
  -- Score components (0–100 each)
  fuel_efficiency_score SMALLINT,
  compliance_score      SMALLINT,
  idle_time_score       SMALLINT,
  subsidy_capture_score SMALLINT,
  -- Peer comparison
  industry_avg_score    SMALLINT,
  peer_percentile       SMALLINT,
  ai_coaching_tip       TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (fleet_company_id, snapshot_date)
);

-- ─── Edge Layer ───────────────────────────────────────────────────────────────
CREATE TABLE iot_events (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  station_id    UUID REFERENCES stations(id) ON DELETE SET NULL,
  vehicle_id    UUID REFERENCES vehicles(id) ON DELETE SET NULL,
  event_type    TEXT NOT NULL,
  payload       JSONB NOT NULL DEFAULT '{}',
  source        TEXT,
  received_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE fuel_dispenser_readings (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  station_id    UUID NOT NULL REFERENCES stations(id) ON DELETE CASCADE,
  dispenser_id  TEXT NOT NULL,
  nozzle_id     TEXT NOT NULL,
  fuel_type     fuel_type NOT NULL,
  cumulative_l  NUMERIC(12,3),
  reading_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE gps_pings (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vehicle_id  UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  lat         NUMERIC(10,7) NOT NULL,
  lng         NUMERIC(10,7) NOT NULL,
  speed_kmh   NUMERIC(5,1),
  heading_deg SMALLINT,
  pinged_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Integration Layer ────────────────────────────────────────────────────────
CREATE TABLE integration_log (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  integration     TEXT NOT NULL,   -- 'sap', 'kpdn', 'fpx', 'duitnow', 'tng'
  direction       TEXT NOT NULL,   -- 'inbound' | 'outbound'
  status          integration_status NOT NULL,
  payload         JSONB,
  response        JSONB,
  error_message   TEXT,
  duration_ms     INTEGER,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sap_sync_queue (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  entity_type     TEXT NOT NULL,   -- 'transaction' | 'payment' | 'driver'
  entity_id       UUID NOT NULL,
  operation       TEXT NOT NULL,   -- 'create' | 'update' | 'delete'
  payload         JSONB NOT NULL,
  status          integration_status NOT NULL DEFAULT 'pending',
  attempts        SMALLINT NOT NULL DEFAULT 0,
  last_attempt_at TIMESTAMPTZ,
  error_message   TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE payment_gateway_log (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  transaction_id  UUID REFERENCES transactions(id) ON DELETE SET NULL,
  gateway         TEXT NOT NULL,   -- 'fpx' | 'duitnow' | 'tng'
  gateway_ref     TEXT,
  amount_myr      NUMERIC(10,2) NOT NULL,
  status          integration_status NOT NULL,
  request         JSONB,
  response        JSONB,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Alerts ───────────────────────────────────────────────────────────────────
CREATE TABLE alerts (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  fleet_company_id  UUID REFERENCES fleet_companies(id) ON DELETE CASCADE,
  severity          alert_severity NOT NULL DEFAULT 'info',
  category          TEXT NOT NULL,  -- 'anomaly' | 'policy' | 'wallet' | 'subsidy' | 'system'
  title             TEXT NOT NULL,
  message           TEXT NOT NULL,
  entity_type       TEXT,           -- 'transaction' | 'vehicle' | 'driver'
  entity_id         UUID,
  is_acknowledged   BOOLEAN NOT NULL DEFAULT false,
  acknowledged_by   UUID REFERENCES users(id) ON DELETE SET NULL,
  acknowledged_at   TIMESTAMPTZ,
  ai_reason         TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Indexes ──────────────────────────────────────────────────────────────────
CREATE INDEX idx_transactions_fleet_company   ON transactions(fleet_company_id);
CREATE INDEX idx_transactions_fueled_at       ON transactions(fueled_at DESC);
CREATE INDEX idx_transactions_vehicle         ON transactions(vehicle_id);
CREATE INDEX idx_transactions_driver          ON transactions(driver_id);
CREATE INDEX idx_transactions_status          ON transactions(status);
CREATE INDEX idx_wallet_ledger_wallet         ON wallet_ledger(wallet_id);
CREATE INDEX idx_wallet_ledger_created        ON wallet_ledger(created_at DESC);
CREATE INDEX idx_subsidy_claims_fleet         ON subsidy_claims(fleet_company_id);
CREATE INDEX idx_subsidy_claims_status        ON subsidy_claims(status);
CREATE INDEX idx_gps_pings_vehicle_time       ON gps_pings(vehicle_id, pinged_at DESC);
CREATE INDEX idx_alerts_fleet_unacked         ON alerts(fleet_company_id, is_acknowledged);
CREATE INDEX idx_benchmark_fleet_date         ON benchmark_snapshots(fleet_company_id, snapshot_date DESC);
CREATE INDEX idx_iot_events_vehicle           ON iot_events(vehicle_id, received_at DESC);

-- ─── Updated-at trigger ───────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

DO $$ DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['companies','fleet_companies','users','vehicles','drivers','wallet_accounts','policies'] LOOP
    EXECUTE format('CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON %s FOR EACH ROW EXECUTE FUNCTION set_updated_at()', t, t);
  END LOOP;
END; $$;
