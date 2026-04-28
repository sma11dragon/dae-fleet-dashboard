// Per-fleet AI configuration: encryption, tier logic, usage tracking

import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "crypto";
import { query, queryOne } from "@/lib/db";

const ALGORITHM = "aes-256-gcm";

function getDerivedKey(): Buffer {
  const secret = process.env.ENCRYPTION_KEY ?? "dev-only-key-set-ENCRYPTION_KEY-in-production";
  return scryptSync(secret, "fleet-ai-key-salt", 32);
}

export function encryptApiKey(plaintext: string): string {
  const key = getDerivedKey();
  const iv  = randomBytes(16);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptApiKey(stored: string): string {
  const key = getDerivedKey();
  const parts = stored.split(":");
  if (parts.length !== 3) throw new Error("Invalid encrypted key format");
  const [ivHex, authTagHex, encryptedHex] = parts;
  const iv        = Buffer.from(ivHex,        "hex");
  const authTag   = Buffer.from(authTagHex,   "hex");
  const encrypted = Buffer.from(encryptedHex, "hex");
  const decipher  = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  return decipher.update(encrypted).toString("utf8") + decipher.final("utf8");
}

export function maskApiKey(decrypted: string): string {
  if (decrypted.length <= 8) return "••••••••";
  return decrypted.slice(0, 6) + "••••••••" + decrypted.slice(-4);
}

// ─── Config shape ─────────────────────────────────────────────────────────────

export interface FleetAIConfig {
  tier:              "starter" | "pro" | "enterprise";
  apiProvider:       string;
  modelName:         string | null;
  customBaseUrl:     string | null;
  apiKeyEncrypted:   string | null;
  dailyQueryCount:   number;
  dailyQueryDate:    string;  // YYYY-MM-DD
  dailyQueryLimit:   number;
  keyLastTestedAt:   string | null;
  keyTestOk:         boolean | null;
}

// ─── DB helpers ───────────────────────────────────────────────────────────────

export async function getFleetAIConfig(fleetCompanyId: string): Promise<FleetAIConfig> {
  const row = await queryOne<{
    tier: string; api_provider: string; model_name: string | null;
    custom_base_url: string | null; api_key_encrypted: string | null;
    daily_query_count: number; daily_query_date: string; daily_query_limit: number;
    key_last_tested_at: string | null; key_test_ok: boolean | null;
  }>(
    `SELECT tier, api_provider, model_name, custom_base_url, api_key_encrypted,
            daily_query_count, daily_query_date::text, daily_query_limit,
            key_last_tested_at, key_test_ok
     FROM fleet_ai_config WHERE fleet_company_id = $1`,
    [fleetCompanyId]
  );

  if (!row) {
    // Auto-create starter config on first access
    await query(
      `INSERT INTO fleet_ai_config (fleet_company_id) VALUES ($1) ON CONFLICT DO NOTHING`,
      [fleetCompanyId]
    );
    return defaultStarterConfig();
  }

  return {
    tier:             (row.tier as FleetAIConfig["tier"]) ?? "starter",
    apiProvider:      row.api_provider ?? "openrouter",
    modelName:        row.model_name,
    customBaseUrl:    row.custom_base_url,
    apiKeyEncrypted:  row.api_key_encrypted,
    dailyQueryCount:  row.daily_query_count ?? 0,
    dailyQueryDate:   row.daily_query_date ?? todayStr(),
    dailyQueryLimit:  row.daily_query_limit ?? 20,
    keyLastTestedAt:  row.key_last_tested_at,
    keyTestOk:        row.key_test_ok,
  };
}

export async function incrementDailyUsage(fleetCompanyId: string): Promise<void> {
  const today = todayStr();
  await query(
    `INSERT INTO fleet_ai_config (fleet_company_id, daily_query_count, daily_query_date)
     VALUES ($1, 1, $2::date)
     ON CONFLICT (fleet_company_id) DO UPDATE SET
       daily_query_count = CASE
         WHEN fleet_ai_config.daily_query_date = $2::date THEN fleet_ai_config.daily_query_count + 1
         ELSE 1
       END,
       daily_query_date = $2::date`,
    [fleetCompanyId, today]
  );
}

export async function saveFleetAIConfig(
  fleetCompanyId: string,
  updates: Partial<{
    tier: string;
    apiKeyEncrypted: string | null;
    apiProvider: string;
    modelName: string | null;
    customBaseUrl: string | null;
    keyLastTestedAt: string | null;
    keyTestOk: boolean | null;
  }>
): Promise<void> {
  const fields: string[] = ["updated_at = now()"];
  const params: unknown[] = [fleetCompanyId];

  function add(col: string, val: unknown) {
    params.push(val);
    fields.push(`${col} = $${params.length}`);
  }

  if (updates.tier              !== undefined) add("tier",               updates.tier);
  if (updates.apiKeyEncrypted   !== undefined) add("api_key_encrypted",  updates.apiKeyEncrypted);
  if (updates.apiProvider       !== undefined) add("api_provider",       updates.apiProvider);
  if (updates.modelName         !== undefined) add("model_name",         updates.modelName);
  if (updates.customBaseUrl     !== undefined) add("custom_base_url",    updates.customBaseUrl);
  if (updates.keyLastTestedAt   !== undefined) add("key_last_tested_at", updates.keyLastTestedAt);
  if (updates.keyTestOk         !== undefined) add("key_test_ok",        updates.keyTestOk);

  await query(
    `INSERT INTO fleet_ai_config (fleet_company_id) VALUES ($1)
     ON CONFLICT (fleet_company_id) DO UPDATE SET ${fields.join(", ")}`,
    params
  );
}

// ─── Resolve which API key + model to use for a request ──────────────────────

export interface ResolvedAIKey {
  apiKey: string;
  model:  string;
  baseUrl?: string;
}

export function resolveAIKey(config: FleetAIConfig): ResolvedAIKey | null {
  if (config.tier === "starter") {
    const key = process.env.OPENROUTER_API_KEY;
    if (!key || key === "placeholder") return null;
    return {
      apiKey:  key,
      model:   process.env.AI_PROVIDER === "deepseek"
                 ? "deepseek/deepseek-chat"
                 : (process.env.AI_MODEL ?? "deepseek/deepseek-chat"),
      baseUrl: "https://openrouter.ai/api/v1",
    };
  }

  if (!config.apiKeyEncrypted) return null;
  try {
    const apiKey = decryptApiKey(config.apiKeyEncrypted);
    const model  = config.modelName ?? "deepseek/deepseek-chat";
    const baseUrl =
      config.apiProvider === "openai"  ? "https://api.openai.com/v1" :
      config.apiProvider === "custom"  ? (config.customBaseUrl ?? "https://openrouter.ai/api/v1") :
      "https://openrouter.ai/api/v1";
    return { apiKey, model, baseUrl };
  } catch {
    return null;
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function todayStr(): string {
  return new Date().toISOString().split("T")[0];
}

function defaultStarterConfig(): FleetAIConfig {
  return {
    tier: "starter", apiProvider: "openrouter", modelName: null,
    customBaseUrl: null, apiKeyEncrypted: null,
    dailyQueryCount: 0, dailyQueryDate: todayStr(),
    dailyQueryLimit: 20, keyLastTestedAt: null, keyTestOk: null,
  };
}
