import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query } from "@/lib/db";

// Stub responses per integration type
const STUBS: Record<string, { success: string; failure: string }> = {
  sap: {
    success: "Connected to SAP S/4HANA · RFC v7.50 · Latency {ms}ms",
    failure: "RFC connection refused — check SAP system ID and host reachability",
  },
  fpx: {
    success: "FPX gateway handshake OK · Merchant {merchant_id} active · Env: {environment}",
    failure: "FPX gateway timeout — verify merchant ID and API key",
  },
  duitnow: {
    success: "DuitNow API OK · Merchant {merchant_id} verified · QR generation enabled",
    failure: "DuitNow auth failed — check merchant ID and API key",
  },
  tng: {
    success: "TnG e-Wallet API OK · App {app_id} registered · Balance inquiry enabled",
    failure: "TnG app auth rejected — verify App ID and API key",
  },
  kpdn: {
    success: "KPDN API reachable · Company {company_reg} registered · Quota: 4800/5000 calls remaining",
    failure: "KPDN API unreachable — check endpoint URL and API key",
  },
  lhdn: {
    success: "LHDN MyInvois API OK · TIN {tin} validated · e-Invoice submission ready",
    failure: "LHDN auth failed — check TIN, client ID and client secret",
  },
};

function interpolate(template: string, config: Record<string, string>, ms: number) {
  return template
    .replace("{ms}", String(ms))
    .replace("{merchant_id}", config.merchant_id ?? "—")
    .replace("{environment}", config.environment ?? "sandbox")
    .replace("{app_id}", config.app_id ?? "—")
    .replace("{company_reg}", config.company_reg ?? "—")
    .replace("{tin}", config.tin ?? "—");
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ type: string }> }) {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const { type } = await params;
  const stub = STUBS[type];
  if (!stub) return NextResponse.json({ error: "Unknown integration type" }, { status: 400 });

  const body = await req.json() as { config?: Record<string, string> };
  const config = body.config ?? {};

  // Simulate realistic latency
  const latency = 200 + Math.floor(Math.random() * 600);
  await new Promise((r) => setTimeout(r, latency));

  // Fail if obviously empty config (no meaningful fields filled)
  const meaningfulFields = Object.values(config).filter((v) => v && v !== "••••••••" && v.length > 3);
  const success = meaningfulFields.length >= 1;

  const message = success
    ? interpolate(stub.success, config, latency)
    : stub.failure;

  // Persist result
  await query(
    `UPDATE integration_configs
     SET last_tested_at = now(), last_test_status = $1, last_test_message = $2
     WHERE fleet_company_id = $3 AND integration = $4`,
    [success ? "success" : "failed", message, fid, type]
  );

  // Write to integration_log
  await query(
    `INSERT INTO integration_log (integration, direction, status, payload, response, duration_ms)
     VALUES ($1, 'outbound', $2, $3, $4, $5)`,
    [
      type,
      success ? "success" : "failed",
      JSON.stringify({ action: "test_connection" }),
      JSON.stringify({ message }),
      latency,
    ]
  );

  return NextResponse.json({ success, message, latency });
}
