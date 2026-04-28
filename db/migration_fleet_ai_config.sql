-- Per-fleet AI configuration: tier, bring-your-own key, usage tracking

CREATE TABLE IF NOT EXISTS fleet_ai_config (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  fleet_company_id    UUID NOT NULL UNIQUE REFERENCES fleet_companies(id) ON DELETE CASCADE,
  -- Tier: starter (shared key, rate-limited) | pro (own key) | enterprise (custom endpoint)
  tier                TEXT NOT NULL DEFAULT 'starter',
  -- Pro / Enterprise: encrypted API key
  api_key_encrypted   TEXT,
  api_provider        TEXT NOT NULL DEFAULT 'openrouter',  -- openrouter | openai | custom
  model_name          TEXT,                                -- e.g. deepseek/deepseek-chat
  custom_base_url     TEXT,                                -- Enterprise: OpenAI-compatible endpoint
  -- Starter usage tracking (resets daily)
  daily_query_count   INTEGER NOT NULL DEFAULT 0,
  daily_query_date    DATE NOT NULL DEFAULT CURRENT_DATE,
  daily_query_limit   INTEGER NOT NULL DEFAULT 20,
  -- Key health
  key_last_tested_at  TIMESTAMPTZ,
  key_test_ok         BOOLEAN,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_fleet_ai_config_fleet ON fleet_ai_config(fleet_company_id);
