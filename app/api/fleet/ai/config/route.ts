import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  getFleetAIConfig,
  saveFleetAIConfig,
  encryptApiKey,
  decryptApiKey,
  maskApiKey,
} from "@/lib/ai-config";

// ─── GET — return current config (key is masked) ─────────────────────────────

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "FLEET_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const config = await getFleetAIConfig(fid);

  // Decrypt just enough to show masked version — never expose plaintext
  let maskedKey: string | null = null;
  if (config.apiKeyEncrypted) {
    try { maskedKey = maskApiKey(decryptApiKey(config.apiKeyEncrypted)); } catch { maskedKey = "••••••••"; }
  }

  const today = new Date().toISOString().split("T")[0];
  const usedToday = config.dailyQueryDate === today ? config.dailyQueryCount : 0;

  return NextResponse.json({
    tier:           config.tier,
    apiProvider:    config.apiProvider,
    modelName:      config.modelName,
    customBaseUrl:  config.customBaseUrl,
    maskedKey,
    dailyQueryLimit:  config.dailyQueryLimit,
    usedToday,
    keyLastTestedAt:  config.keyLastTestedAt,
    keyTestOk:        config.keyTestOk,
  });
}

// ─── POST — save key or test connection ──────────────────────────────────────

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== "FLEET_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const body = await req.json() as {
    action: "save" | "test" | "remove";
    apiKey?: string;
    apiProvider?: string;
    modelName?: string;
    customBaseUrl?: string;
  };

  const { action, apiProvider, modelName, customBaseUrl } = body;
  const rawKey = (body.apiKey ?? "").trim();

  // ── Test connection ────────────────────────────────────────────────────────
  if (action === "test") {
    if (!rawKey) return NextResponse.json({ error: "API key required" }, { status: 400 });

    const baseUrl =
      apiProvider === "openai"  ? "https://api.openai.com/v1" :
      apiProvider === "custom"  ? (customBaseUrl ?? "https://openrouter.ai/api/v1") :
      "https://openrouter.ai/api/v1";

    const model =
      modelName ?? (apiProvider === "openai" ? "gpt-4o-mini" : "deepseek/deepseek-chat");

    try {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${rawKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://fleet.daeit.com.sg",
          "X-Title": "DAE Fleet Dashboard",
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content: "Reply with exactly: connection_ok" }],
          max_tokens: 20,
          temperature: 0,
        }),
      });

      if (!res.ok) {
        const err = await res.text();
        // Save test result
        await saveFleetAIConfig(fid, {
          keyLastTestedAt: new Date().toISOString(),
          keyTestOk: false,
        });
        return NextResponse.json({ ok: false, error: `Provider returned ${res.status}: ${err.slice(0, 200)}` });
      }

      await saveFleetAIConfig(fid, {
        keyLastTestedAt: new Date().toISOString(),
        keyTestOk: true,
      });
      return NextResponse.json({ ok: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Connection failed";
      return NextResponse.json({ ok: false, error: msg });
    }
  }

  // ── Save configuration ─────────────────────────────────────────────────────
  if (action === "save") {
    if (!rawKey) return NextResponse.json({ error: "API key required" }, { status: 400 });

    const encrypted = encryptApiKey(rawKey);
    await saveFleetAIConfig(fid, {
      tier:           "pro",
      apiKeyEncrypted: encrypted,
      apiProvider:    apiProvider ?? "openrouter",
      modelName:      modelName   ?? null,
      customBaseUrl:  customBaseUrl ?? null,
      keyTestOk:      null,
      keyLastTestedAt: null,
    });
    return NextResponse.json({ ok: true });
  }

  // ── Remove key (downgrade to Starter) ─────────────────────────────────────
  if (action === "remove") {
    await saveFleetAIConfig(fid, {
      tier:            "starter",
      apiKeyEncrypted: null,
      modelName:       null,
      customBaseUrl:   null,
      keyTestOk:       null,
      keyLastTestedAt: null,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
