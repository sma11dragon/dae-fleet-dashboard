import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

const ALLOWED_TYPES = ["sap", "fpx", "duitnow", "tng", "kpdn", "lhdn"];

// Mask sensitive keys before returning to client
const SENSITIVE_KEYS = ["password", "api_key", "client_secret", "client_id"];
function maskConfig(config: Record<string, string>) {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(config)) {
    out[k] = SENSITIVE_KEYS.includes(k) && v ? "••••••••" : v;
  }
  return out;
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ type: string }> }) {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const { type } = await params;
  if (!ALLOWED_TYPES.includes(type)) return NextResponse.json({ error: "Unknown integration type" }, { status: 400 });

  const row = await queryOne<{
    is_enabled: boolean;
    config: Record<string, string>;
    last_tested_at: string | null;
    last_test_status: string | null;
    last_test_message: string | null;
  }>(
    `SELECT is_enabled, config, last_tested_at, last_test_status, last_test_message
     FROM integration_configs WHERE fleet_company_id = $1 AND integration = $2`,
    [fid, type]
  );

  return NextResponse.json({
    integration: type,
    is_enabled: row?.is_enabled ?? false,
    config: maskConfig(row?.config ?? {}),
    last_tested_at: row?.last_tested_at ?? null,
    last_test_status: row?.last_test_status ?? null,
    last_test_message: row?.last_test_message ?? null,
  });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ type: string }> }) {
  const session = await auth();
  if (!session?.user || session.user.role !== "FLEET_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const { type } = await params;
  if (!ALLOWED_TYPES.includes(type)) return NextResponse.json({ error: "Unknown integration type" }, { status: 400 });

  const body = await req.json() as { is_enabled?: boolean; config?: Record<string, string> };

  // Fetch existing config so we can merge (preserve masked fields the client didn't change)
  const existing = await queryOne<{ config: Record<string, string> }>(
    `SELECT config FROM integration_configs WHERE fleet_company_id = $1 AND integration = $2`,
    [fid, type]
  );

  // Merge: if client sends "••••••••" for a sensitive key, keep existing value
  const merged: Record<string, string> = { ...(existing?.config ?? {}) };
  if (body.config) {
    for (const [k, v] of Object.entries(body.config)) {
      if (v !== "••••••••") merged[k] = v;
    }
  }

  await query(
    `INSERT INTO integration_configs (fleet_company_id, integration, is_enabled, config)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (fleet_company_id, integration)
     DO UPDATE SET is_enabled = EXCLUDED.is_enabled, config = EXCLUDED.config, updated_at = now()`,
    [fid, type, body.is_enabled ?? false, JSON.stringify(merged)]
  );

  return NextResponse.json({ ok: true });
}
