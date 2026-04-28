// Two-stage text-to-SQL AI pipeline
//
// Stage 1 — SQL generation: AI translates natural language → PostgreSQL SELECT
// Stage 2 — Result formatting: AI interprets real DB rows → {type, data, insight, chartConfig}
//
// Few-shot learning: top-rated (thumbs_up=true) past Q&A pairs from ai_query_log
// are injected into the Stage 1 prompt so the model improves with usage.

const OPENROUTER_BASE = "https://openrouter.ai/api/v1";

const MODEL_MAP: Record<string, string> = {
  deepseek: "deepseek/deepseek-chat",
  gpt4o:    "openai/gpt-4o",
  claude:   "anthropic/claude-3.5-sonnet",
  gemini:   "google/gemini-pro-1.5",
};

export type AIResponseType = "chart" | "table" | "text";

export interface ChartConfig {
  chartType: "bar" | "line" | "pie" | "area";
  xKey: string;
  yKey: string;
  title: string;
}

export interface AIResponse {
  type: AIResponseType;
  data: Record<string, unknown>[];
  insight: string;
  confidence?: number;           // 0–1
  caveats?: string;              // methodology notes when confidence < 0.8
  suggested_followups?: string[]; // 2 better follow-up questions
  chartConfig?: ChartConfig;
  sqlUsed?: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Extract JSON from LLM output that may have markdown fences or preamble */
function extractJSON(text: string): string {
  // Strip ```json ... ``` or ``` ... ``` fences
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) return fenced[1].trim();
  // Fall back to first { ... last }
  const start = text.indexOf("{");
  const end   = text.lastIndexOf("}");
  if (start !== -1 && end > start) return text.slice(start, end + 1);
  return text;
}

/** Round long decimals in data rows — Postgres returns NUMERIC as string */
function roundData(data: Record<string, unknown>[]): Record<string, unknown>[] {
  return data.map(row => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      if (typeof v === "string" && /^-?\d+\.\d{3,}$/.test(v)) {
        out[k] = parseFloat(parseFloat(v).toFixed(2));
      } else if (typeof v === "number" && !Number.isInteger(v)) {
        out[k] = Math.round(v * 100) / 100;
      } else {
        out[k] = v;
      }
    }
    return out;
  });
}

export interface FewShotExample {
  question: string;
  sql: string;
}

// ─── Schema description injected into the SQL generation prompt ──────────────

const SCHEMA = `
PostgreSQL tables (fleet fuel management system):

transactions(id UUID, fleet_company_id UUID, vehicle_id UUID, driver_id UUID, station_id UUID,
  fuel_type TEXT [RON95|RON97|DIESEL|DIESEL_B10|EV],
  liters NUMERIC, unit_price_myr NUMERIC, total_myr NUMERIC, odometer_km NUMERIC,
  payment_method TEXT, status TEXT [approved|pending|declined|flagged],
  subsidy_eligible BOOL, is_anomaly BOOL, anomaly_reason TEXT, fueled_at TIMESTAMPTZ)

vehicles(id UUID, fleet_company_id UUID, plate TEXT, make TEXT, model TEXT, year SMALLINT,
  fuel_type TEXT, status TEXT [active|idle|maintenance|offline],
  odometer_km NUMERIC, fuel_level_pct SMALLINT, driver_id UUID)

drivers(id UUID, fleet_company_id UUID, full_name TEXT, ic_number TEXT,
  status TEXT [active|inactive|suspended],
  daily_limit_myr NUMERIC, daily_limit_liters NUMERIC,
  benchmark_score SMALLINT [0-100])

wallet_accounts(id UUID, fleet_company_id UUID, balance_myr NUMERIC, credit_limit_myr NUMERIC, low_balance_alert NUMERIC)

subsidy_claims(id UUID, fleet_company_id UUID, vehicle_id UUID, driver_id UUID, transaction_id UUID,
  fuel_type TEXT, liters_claimed NUMERIC, amount_myr NUMERIC,
  status TEXT [eligible|claimed|rejected|pending])

benchmark_snapshots(id UUID, fleet_company_id UUID, snapshot_date DATE,
  score SMALLINT, fuel_efficiency_score SMALLINT, compliance_score SMALLINT,
  idle_time_score SMALLINT, subsidy_capture_score SMALLINT,
  industry_avg_score SMALLINT, peer_percentile SMALLINT, ai_coaching_tip TEXT)

alerts(id UUID, fleet_company_id UUID, severity TEXT [info|warning|critical],
  category TEXT [anomaly|policy|wallet|subsidy|system],
  title TEXT, message TEXT, is_acknowledged BOOL, ai_reason TEXT, created_at TIMESTAMPTZ)

stations(id UUID, company_id UUID, name TEXT, address TEXT)

JOIN NOTES:
- transaction driver name: JOIN drivers d ON d.id = t.driver_id → d.full_name
- transaction vehicle plate: JOIN vehicles v ON v.id = t.vehicle_id → v.plate
- transaction station name: JOIN stations s ON s.id = t.station_id → s.name
- vehicle's current driver: JOIN drivers d ON d.id = v.driver_id → d.full_name

DATA LIMITATIONS (answer "CANNOT_ANSWER" if asked about these):
- No driver hours, shift times, or work schedules
- No GPS route data or trip distance (only point-in-time odometer readings)
- No real-time sensor data
`;

const SQL_SYSTEM_PROMPT = (fid: string, examples: FewShotExample[]) => {
  const shots = examples.length > 0
    ? "\n\nFew-shot examples (highly-rated past queries — follow this SQL style):\n" +
      examples.map((e, i) => `Example ${i + 1}:\nQuestion: ${e.question}\nSQL: ${e.sql}`).join("\n\n")
    : "";

  return `You are a PostgreSQL expert for a fleet fuel management system.
Given a user question, write exactly one SELECT query that answers it.

${SCHEMA}

STRICT RULES:
1. Return ONLY the raw SQL — no explanation, no markdown fences, no comments.
2. Every table you query MUST be filtered by fleet_company_id = '${fid}'.
3. Only SELECT statements allowed. Never mutate data.
4. Add LIMIT 50 unless the user asks for more data.
5. Always JOIN vehicles and drivers when querying transactions to get plate and full_name.
6. WINDOW FUNCTIONS: Never nest a window function (LAG, LEAD, ROW_NUMBER, RANK, etc.) inside an aggregate (SUM, AVG, COUNT, etc.) — PostgreSQL forbids this. If you need odometer deltas, use a CTE: WITH ordered AS (SELECT *, LAG(odometer_km) OVER (PARTITION BY vehicle_id ORDER BY fueled_at) AS prev_odo FROM transactions WHERE fleet_company_id = '${fid}') SELECT ... FROM ordered WHERE prev_odo IS NOT NULL GROUP BY ...
7. FUEL EFFICIENCY: Prefer AVG(t.liters) AS avg_liters_per_fill as a simple proxy. Only compute liters/100km via a CTE if strictly needed.
8. DATE FORMATTING: For time-series, group by date_trunc('day', fueled_at)::date AS day or date_trunc('month', fueled_at)::date AS month — this returns clean YYYY-MM-DD strings, not full ISO timestamps.
9. If the question is about data not in the schema, return the single word: CANNOT_ANSWER${shots}`;
};

const FORMAT_SYSTEM_PROMPT = `You are a data analyst for a fleet fuel management dashboard.
Given a user question and real database rows (JSON), respond with ONLY a raw JSON object — no markdown fences, no explanation outside the JSON.

{
  "type": "chart" | "table" | "text",
  "data": [ ...rows with numeric strings rounded to 2 decimal places... ],
  "insight": "2-3 sentences citing specific numbers from the data and what they mean in fleet context",
  "confidence": 0.0 to 1.0,
  "caveats": "Explain methodology limits or data gaps if confidence < 0.8, otherwise empty string",
  "suggested_followups": ["refined question 1", "refined question 2"],
  "chartConfig": { "chartType": "bar"|"line"|"pie"|"area", "xKey": "...", "yKey": "...", "title": "..." }
}

Confidence scoring guide:
- 0.9–1.0: Data directly and completely answers the question
- 0.6–0.8: Data uses a proxy metric or covers only part of the question
- 0.0–0.5: Question is ambiguous, data is indirect, or methodology is unreliable

Rules:
- "chart": time-series, comparisons, distributions — chartConfig required
- "table": ranked lists, transaction records, vehicle/driver breakdowns
- "text": empty results or advisory answers — data: []
- insight MUST reference actual values from the rows
- Round all long decimal numbers to 2 decimal places in the data array
- When confidence < 0.8, caveats MUST explain what the data can and cannot prove
- suggested_followups: 2 questions that would give more precise or complete answers
- chartConfig only when type = "chart"
- Do NOT invent numbers — only use what the DB returned
- Currency is MYR`;

// ─── OpenAI-compatible call helper ───────────────────────────────────────────

export interface AIKeyConfig {
  apiKey: string;
  model:  string;
  baseUrl?: string;
}

async function callLLM(
  messages: { role: string; content: string }[],
  maxTokens = 800,
  keyConfig?: AIKeyConfig
): Promise<string> {
  const apiKey  = keyConfig?.apiKey  ?? process.env.OPENROUTER_API_KEY!;
  const model   = keyConfig?.model   ?? (MODEL_MAP[process.env.AI_PROVIDER ?? "deepseek"] ?? MODEL_MAP.deepseek);
  const baseUrl = keyConfig?.baseUrl ?? OPENROUTER_BASE;

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://fleet.daeit.com.sg",
      "X-Title": "DAE Fleet Dashboard",
    },
    body: JSON.stringify({ model, messages, temperature: 0.1, max_tokens: maxTokens }),
  });

  if (!res.ok) throw new Error(`AI provider error ${res.status}: ${await res.text()}`);
  const json = await res.json() as { choices: { message: { content: string } }[] };
  return (json.choices?.[0]?.message?.content ?? "").trim();
}

// ─── SQL safety validator ─────────────────────────────────────────────────────

const FORBIDDEN = /\b(INSERT|UPDATE|DELETE|DROP|TRUNCATE|CREATE|ALTER|GRANT|REVOKE|EXEC|EXECUTE|pg_|information_schema)\b/i;

function validateSQL(sql: string, fleetCompanyId: string): { ok: boolean; reason?: string } {
  const upper = sql.toUpperCase().trim();
  if (!upper.startsWith("SELECT") && !upper.startsWith("WITH")) return { ok: false, reason: "Not a SELECT statement" };
  if (FORBIDDEN.test(sql)) return { ok: false, reason: "Contains forbidden keywords" };
  if (!sql.includes(fleetCompanyId)) return { ok: false, reason: "Missing fleet_company_id filter" };
  return { ok: true };
}

// ─── Main export ─────────────────────────────────────────────────────────────

export async function askAIWithSQL(
  userMessage: string,
  fleetCompanyId: string,
  executeQuery: (sql: string) => Promise<Record<string, unknown>[]>,
  fewShotExamples: FewShotExample[] = [],
  keyConfig?: AIKeyConfig
): Promise<AIResponse> {
  // No key available at all — return mock
  if (!keyConfig) {
    return mockAIResponse(userMessage);
  }

  // ── Stage 1: Generate SQL ──────────────────────────────────────────────────
  const rawSQL = await callLLM([
    { role: "system", content: SQL_SYSTEM_PROMPT(fleetCompanyId, fewShotExamples) },
    { role: "user",   content: userMessage },
  ], 500, keyConfig);

  // Handle "data not available" gracefully
  if (rawSQL === "CANNOT_ANSWER" || rawSQL.startsWith("CANNOT_ANSWER")) {
    return {
      type: "text",
      data: [],
      insight: "This question requires data that isn't tracked in the system — for example, driver working hours, GPS routes, or real-time telemetry. I can answer questions about fuel transactions, vehicle status, spend amounts, anomalies, subsidies, and benchmarks.",
    };
  }

  // Strip trailing semicolons/comments
  const cleanSQL = rawSQL.replace(/--[^\n]*/g, "").replace(/;[\s\S]*$/, "").trim();

  const check = validateSQL(cleanSQL, fleetCompanyId);
  if (!check.ok) {
    return {
      type: "text",
      data: [],
      insight: `I generated a query but it failed a safety check (${check.reason}). Please try rephrasing your question.`,
      sqlUsed: cleanSQL,
    };
  }

  // ── Stage 2: Execute against real DB (with one auto-retry on SQL error) ──
  let rows: Record<string, unknown>[] = [];
  let finalSQL = cleanSQL;

  try {
    rows = await executeQuery(cleanSQL);
  } catch (firstErr) {
    const errMsg = firstErr instanceof Error ? firstErr.message : "Query error";

    // Ask AI to fix the specific error
    const fixedRaw = await callLLM([
      { role: "system",    content: SQL_SYSTEM_PROMPT(fleetCompanyId, fewShotExamples) },
      { role: "user",      content: userMessage },
      { role: "assistant", content: cleanSQL },
      { role: "user",      content: `That SQL failed with this PostgreSQL error: "${errMsg}"\nRewrite it to fix the error. Return ONLY the corrected SQL.` },
    ], 600, keyConfig);

    const fixedSQL = fixedRaw.replace(/--[^\n]*/g, "").replace(/;[\s\S]*$/, "").trim();
    const fixCheck = validateSQL(fixedSQL, fleetCompanyId);

    if (!fixCheck.ok) {
      return {
        type: "text",
        data: [],
        insight: `The query failed (${errMsg}) and the auto-corrected version didn't pass validation. Please try rephrasing your question.`,
        sqlUsed: cleanSQL,
      };
    }

    try {
      rows = await executeQuery(fixedSQL);
      finalSQL = fixedSQL;
    } catch (secondErr) {
      const msg2 = secondErr instanceof Error ? secondErr.message : "Query error";
      return {
        type: "text",
        data: [],
        insight: `The query failed after two attempts. Last error: ${msg2}. Please try rephrasing your question.`,
        sqlUsed: fixedSQL,
      };
    }
  }

  // ── Stage 3: Format real results ──────────────────────────────────────────
  const formatPrompt = `Question: ${userMessage}\n\nDatabase returned ${rows.length} row(s):\n${JSON.stringify(rows.slice(0, 50), null, 2)}`;

  const formatted = await callLLM([
    { role: "system", content: FORMAT_SYSTEM_PROMPT },
    { role: "user",   content: formatPrompt },
  ], 1000, keyConfig);

  try {
    const parsed = JSON.parse(extractJSON(formatted)) as AIResponse;
    return { ...parsed, data: roundData(parsed.data ?? []), sqlUsed: finalSQL };
  } catch {
    // Fallback when JSON parse still fails — at least round the numbers
    return {
      type: rows.length > 0 ? "table" : "text",
      data: roundData(rows.slice(0, 50)),
      insight: rows.length > 0
        ? `Found ${rows.length} result(s). The AI couldn't format a full analysis — see the table. Try adding more context to your question for a richer response.`
        : "No results found for this query.",
      confidence: 0.5,
      caveats: "AI formatting step failed — raw data is shown. Try rephrasing for a more detailed analysis.",
      suggested_followups: ["Show this data with more details", "Explain what this metric means"],
      sqlUsed: finalSQL,
    };
  }
}

// ─── Mock fallback (no API key) ───────────────────────────────────────────────

export function mockAIResponse(query: string): AIResponse {
  const q = query.toLowerCase();

  if (q.includes("spend") && (q.includes("week") || q.includes("day") || q.includes("month"))) {
    return {
      type: "chart",
      data: [
        { day: "Mon", spend_myr: 4820 }, { day: "Tue", spend_myr: 5310 },
        { day: "Wed", spend_myr: 3980 }, { day: "Thu", spend_myr: 6140 },
        { day: "Fri", spend_myr: 7200 }, { day: "Sat", spend_myr: 2100 },
        { day: "Sun", spend_myr: 980 },
      ],
      insight: "⚠ Demo mode (no API key set). Friday had the highest mock spend at RM 7,200. Set OPENROUTER_API_KEY in .env.local to query real data.",
      chartConfig: { chartType: "bar", xKey: "day", yKey: "spend_myr", title: "Daily Fuel Spend (MYR) — Demo Data" },
    };
  }

  if (q.includes("driver")) {
    return {
      type: "table",
      data: [
        { driver: "Ahmad Farid",    trips: 42, total_myr: 8340, avg_liters: 48.2 },
        { driver: "Lim Wei Jian",   trips: 38, total_myr: 7190, avg_liters: 44.6 },
        { driver: "Muthu Rajan",    trips: 35, total_myr: 6820, avg_liters: 51.3 },
        { driver: "Tan Ah Kow",     trips: 31, total_myr: 6100, avg_liters: 39.8 },
        { driver: "Zulkifli Hamid", trips: 28, total_myr: 5430, avg_liters: 55.1 },
      ],
      insight: "⚠ Demo mode — this is mock data. Set OPENROUTER_API_KEY in .env.local to see real driver statistics from your database.",
    };
  }

  if (q.includes("fuel") && q.includes("type")) {
    return {
      type: "chart",
      data: [
        { fuel_type: "RON95", liters: 12480 }, { fuel_type: "DIESEL", liters: 8920 },
        { fuel_type: "RON97", liters: 1340 },  { fuel_type: "DIESEL_B10", liters: 640 },
      ],
      insight: "⚠ Demo mode — mock data. Set OPENROUTER_API_KEY to query real fuel volume from your database.",
      chartConfig: { chartType: "pie", xKey: "fuel_type", yKey: "liters", title: "Fuel Volume by Type (Demo)" },
    };
  }

  return {
    type: "text",
    data: [],
    insight: "⚠ AI is running in demo mode because OPENROUTER_API_KEY is not set. Responses are keyword-matched mock data, not real queries. To enable real AI: add your OpenRouter API key to .env.local and restart the dev server.",
  };
}

// Kept for backwards compat
export async function askAI(userMessage: string): Promise<AIResponse> {
  return mockAIResponse(userMessage);
}
