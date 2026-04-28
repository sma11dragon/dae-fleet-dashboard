-- AI query log: records every Q&A and thumbs up/down feedback
-- Top-rated rows are fed back as few-shot examples to improve future responses

CREATE TABLE IF NOT EXISTS ai_query_log (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  fleet_company_id UUID NOT NULL REFERENCES fleet_companies(id) ON DELETE CASCADE,
  user_id          UUID REFERENCES users(id) ON DELETE SET NULL,
  question         TEXT NOT NULL,
  sql_generated    TEXT,
  row_count        INTEGER,
  response_type    TEXT,   -- chart | table | text
  insight          TEXT,
  thumbs_up        BOOLEAN,   -- NULL = no feedback, TRUE = helpful, FALSE = not helpful
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_query_log_fleet      ON ai_query_log(fleet_company_id);
CREATE INDEX IF NOT EXISTS idx_ai_query_log_thumbs_up  ON ai_query_log(fleet_company_id, thumbs_up);
