import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query } from "@/lib/db";
import { askAIWithSQL, type FewShotExample } from "@/lib/ai";
import {
  getFleetAIConfig,
  incrementDailyUsage,
  resolveAIKey,
} from "@/lib/ai-config";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fid = session.user.fleetCompanyId;
  const uid = session.user.id;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const body = await req.json() as { message?: string };
  const message = (body.message ?? "").trim();
  if (!message) return NextResponse.json({ error: "Empty message" }, { status: 400 });

  // ── Load fleet AI config ───────────────────────────────────────────────────
  const config = await getFleetAIConfig(fid);

  // ── Starter tier: enforce daily rate limit ─────────────────────────────────
  if (config.tier === "starter") {
    const today = new Date().toISOString().split("T")[0];
    const usedToday = config.dailyQueryDate === today ? config.dailyQueryCount : 0;

    if (usedToday >= config.dailyQueryLimit) {
      return NextResponse.json({
        type: "text",
        data: [],
        insight: `You've used all ${config.dailyQueryLimit} free AskDAE queries for today. Queries reset at midnight UTC. Go to **AskDAE Settings** to add your own API key and unlock unlimited queries.`,
        isRateLimited: true,
        usedToday,
        dailyLimit: config.dailyQueryLimit,
      });
    }

    await incrementDailyUsage(fid);
  }

  // ── Resolve which API key to use ───────────────────────────────────────────
  const keyConfig = resolveAIKey(config);

  // ── Load few-shot examples (top-rated past queries) ────────────────────────
  const examples = await query<{ question: string; sql_generated: string }>(
    `SELECT question, sql_generated
     FROM ai_query_log
     WHERE fleet_company_id = $1
       AND thumbs_up = true
       AND sql_generated IS NOT NULL
       AND created_at > now() - interval '30 days'
     ORDER BY created_at DESC
     LIMIT 5`,
    [fid]
  ).catch(() => [] as { question: string; sql_generated: string }[]);

  const fewShots: FewShotExample[] = examples.map(e => ({
    question: e.question,
    sql: e.sql_generated,
  }));

  // ── Execute real DB query (read-only, 10s timeout via pool config) ───────
  async function executeQuery(sql: string): Promise<Record<string, unknown>[]> {
    return query<Record<string, unknown>>(sql, []);
  }

  try {
    const result = await askAIWithSQL(message, fid, executeQuery, fewShots, keyConfig ?? undefined);

    // Normalise — AI occasionally returns data: null instead of data: []
    if (!Array.isArray(result.data)) result.data = [];

    // Log Q&A — return the log ID so the client can submit thumbs feedback
    const logRows = await query<{ id: string }>(
      `INSERT INTO ai_query_log (fleet_company_id, user_id, question, sql_generated, row_count, response_type, insight)
       VALUES ($1, $2::uuid, $3, $4, $5, $6, $7) RETURNING id`,
      [fid, uid, message, result.sqlUsed ?? null, result.data.length, result.type, result.insight]
    ).catch(() => [] as { id: string }[]);

    return NextResponse.json({ ...result, logId: logRows[0]?.id ?? null });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "AI call failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
