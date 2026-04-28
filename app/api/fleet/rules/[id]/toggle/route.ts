import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { invalidateRuleCache } from "@/lib/rule-engine";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: NextRequest, { params }: Params) {
  const session = await auth();
  if (!session?.user || session.user.role !== "FLEET_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const { id } = await params;

  const rows = await query<{ is_active: boolean }>(
    `UPDATE velocity_rules
     SET is_active = NOT is_active, updated_at = now(), last_modified_by = $1
     WHERE id = $2 AND fleet_company_id = $3
     RETURNING is_active`,
    [session.user.id, id, fid]
  );

  if (rows.length === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });

  invalidateRuleCache(fid);
  return NextResponse.json({ is_active: rows[0].is_active });
}
