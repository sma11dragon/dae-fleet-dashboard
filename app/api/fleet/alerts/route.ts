import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const { searchParams } = new URL(req.url);
  const category      = searchParams.get("category") ?? "";
  const severity      = searchParams.get("severity") ?? "";
  const acknowledged  = searchParams.get("acknowledged") ?? "";  // "true" | "false" | ""
  const limit         = Math.min(parseInt(searchParams.get("limit") ?? "50"), 200);
  const offset        = parseInt(searchParams.get("offset") ?? "0");

  const conditions: string[] = ["a.fleet_company_id = $1"];
  const params: unknown[] = [fid];

  if (category)     { conditions.push(`a.category = $${params.length + 1}`);           params.push(category); }
  if (severity)     { conditions.push(`a.severity = $${params.length + 1}::alert_severity`); params.push(severity); }
  if (acknowledged !== "") {
    conditions.push(`a.is_acknowledged = $${params.length + 1}`);
    params.push(acknowledged === "true");
  }

  const where = conditions.join(" AND ");

  const rows = await query<{
    id: string; severity: string; category: string; title: string; message: string;
    entity_type: string | null; entity_id: string | null; is_acknowledged: boolean;
    acknowledged_by_name: string | null; acknowledged_at: string | null;
    ai_reason: string | null; created_at: string;
  }>(
    `SELECT a.id, a.severity, a.category, a.title, a.message,
            a.entity_type, a.entity_id, a.is_acknowledged,
            u.full_name AS acknowledged_by_name, a.acknowledged_at,
            a.ai_reason, a.created_at
     FROM alerts a
     LEFT JOIN users u ON u.id = a.acknowledged_by
     WHERE ${where}
     ORDER BY a.created_at DESC
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, offset]
  );

  const countRow = await query<{ total: string }>(
    `SELECT COUNT(*)::text AS total FROM alerts a WHERE ${where}`,
    params
  );

  return NextResponse.json({ alerts: rows, total: parseInt(countRow[0]?.total ?? "0"), limit, offset });
}

export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fid = session.user.fleetCompanyId;
  const uid = session.user.id;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const body = await req.json() as { id?: string; action?: "acknowledge" | "dismiss" };
  const { id, action } = body;
  if (!id || !action) return NextResponse.json({ error: "id and action required" }, { status: 400 });

  // Verify alert belongs to this fleet
  const existing = await query<{ id: string }>(
    `SELECT id FROM alerts WHERE id = $1::uuid AND fleet_company_id = $2`,
    [id, fid]
  );
  if (existing.length === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (action === "acknowledge") {
    await query(
      `UPDATE alerts SET is_acknowledged = true, acknowledged_by = $1::uuid, acknowledged_at = now() WHERE id = $2::uuid`,
      [uid, id]
    );
  } else if (action === "dismiss") {
    await query(`DELETE FROM alerts WHERE id = $1::uuid`, [id]);
  }

  return NextResponse.json({ ok: true });
}
