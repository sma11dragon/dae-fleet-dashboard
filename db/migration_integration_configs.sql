-- Migration: integration_configs table + seed log data

CREATE TABLE IF NOT EXISTS integration_configs (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  fleet_company_id  UUID REFERENCES fleet_companies(id) ON DELETE CASCADE,
  integration       TEXT NOT NULL,
  is_enabled        BOOLEAN NOT NULL DEFAULT false,
  config            JSONB NOT NULL DEFAULT '{}',
  last_tested_at    TIMESTAMPTZ,
  last_test_status  TEXT,
  last_test_message TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(fleet_company_id, integration)
);

CREATE OR REPLACE TRIGGER integration_configs_updated_at
  BEFORE UPDATE ON integration_configs
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Seed: pre-configure KL Express (fleet 1) with SAP connected, payment partial, gov not configured
INSERT INTO integration_configs (fleet_company_id, integration, is_enabled, config, last_tested_at, last_test_status, last_test_message)
SELECT
  fc.id,
  v.integration,
  v.is_enabled,
  v.config,
  v.last_tested_at,
  v.last_test_status,
  v.last_test_message
FROM fleet_companies fc
CROSS JOIN (VALUES
  (
    'sap',
    true,
    '{"rfc_url":"https://sap-p01.klexpress.com.my:8443","system_id":"P01","client":"100","username":"FLEETADMIN","sync_interval":"hourly","cost_center":"CC-FLEET-001","gl_account":"470000"}'::jsonb,
    now() - interval '2 hours',
    'success',
    'Connected to SAP S/4HANA P01 · Latency 312ms · RFC v7.50'
  ),
  (
    'fpx',
    true,
    '{"merchant_id":"KLE20240301","environment":"production"}'::jsonb,
    now() - interval '1 day',
    'success',
    'FPX gateway handshake OK · Merchant KLE20240301 active'
  ),
  (
    'duitnow',
    false,
    '{"merchant_id":"","environment":"sandbox"}'::jsonb,
    NULL,
    NULL,
    NULL
  ),
  (
    'tng',
    false,
    '{"app_id":"","environment":"sandbox"}'::jsonb,
    NULL,
    NULL,
    NULL
  ),
  (
    'kpdn',
    true,
    '{"api_url":"https://api.kpdn.gov.my/v2","company_reg":"199901012345","submission_format":"monthly"}'::jsonb,
    now() - interval '6 hours',
    'success',
    'KPDN API reachable · Company 199901012345 registered · Quota: 4800/5000 calls remaining'
  ),
  (
    'lhdn',
    false,
    '{"api_url":"https://preprod-api.myinvois.hasil.gov.my","tin":"","environment":"sandbox"}'::jsonb,
    NULL,
    NULL,
    NULL
  )
) AS v(integration, is_enabled, config, last_tested_at, last_test_status, last_test_message)
WHERE fc.name = 'KL Express Logistics'
ON CONFLICT (fleet_company_id, integration) DO NOTHING;

-- Seed: integration_log entries for KL Express (realistic recent history)
INSERT INTO integration_log (integration, direction, status, payload, response, duration_ms, created_at)
SELECT
  v.integration,
  v.direction,
  v.status::integration_status,
  v.payload::jsonb,
  v.response::jsonb,
  v.duration_ms,
  now() - (v.hours_ago || ' hours')::interval
FROM (VALUES
  ('sap',  'outbound', 'success', '{"entity":"transaction","count":47}',    '{"synced":47,"errors":0}',          312,  2),
  ('sap',  'outbound', 'success', '{"entity":"transaction","count":52}',    '{"synced":52,"errors":0}',          298,  3),
  ('sap',  'outbound', 'failed',  '{"entity":"transaction","count":3}',     '{"error":"RFC timeout after 30s"}', 30041, 5),
  ('sap',  'outbound', 'success', '{"entity":"transaction","count":61}',    '{"synced":61,"errors":0}',          341,  6),
  ('sap',  'outbound', 'success', '{"entity":"driver","count":20}',         '{"synced":20,"errors":0}',          189,  24),
  ('fpx',  'inbound',  'success', '{"ref":"FPX20260422001","amount":5000}', '{"status":"authorised"}',           543,  1),
  ('fpx',  'inbound',  'success', '{"ref":"FPX20260421003","amount":3200}', '{"status":"authorised"}',           612,  25),
  ('fpx',  'inbound',  'failed',  '{"ref":"FPX20260420011","amount":1800}', '{"status":"rejected","code":"05"}', 890,  49),
  ('kpdn', 'outbound', 'success', '{"month":"2026-03","claims":12}',        '{"accepted":12,"ref":"KPDN-20260323-0091"}', 1240, 720),
  ('kpdn', 'outbound', 'success', '{"month":"2026-02","claims":9}',         '{"accepted":9,"ref":"KPDN-20260223-0044"}',  980,  1464)
) AS v(integration, direction, status, payload, response, duration_ms, hours_ago)
ON CONFLICT DO NOTHING;
