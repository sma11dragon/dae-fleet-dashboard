import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const configs = await query<{
    integration: string;
    is_enabled: boolean;
    config: Record<string, string>;
    last_tested_at: string | null;
    last_test_status: string | null;
    last_test_message: string | null;
    updated_at: string;
  }>(
    `SELECT integration, is_enabled, config, last_tested_at, last_test_status, last_test_message, updated_at
     FROM integration_configs WHERE fleet_company_id = $1 ORDER BY integration`,
    [fid]
  );

  const logs = await query<{
    integration: string;
    direction: string;
    status: string;
    error_message: string | null;
    duration_ms: number;
    created_at: string;
  }>(
    `SELECT integration, direction, status, error_message, duration_ms, created_at
     FROM integration_log
     ORDER BY created_at DESC
     LIMIT 50`,
    []
  );

  // Count pending SAP sync queue items
  const sapPending = await queryOne<{ count: string }>(
    `SELECT COUNT(*) AS count FROM sap_sync_queue WHERE status = 'pending'`,
    []
  );

  return NextResponse.json({
    configs,
    logs,
    sapPendingCount: parseInt(sapPending?.count ?? "0"),
  });
}
