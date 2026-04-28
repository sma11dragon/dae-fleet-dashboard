import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import { invalidateRuleCache } from "@/lib/rule-engine";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const { id } = await params;

  const rule = await queryOne(
    `SELECT * FROM velocity_rules WHERE id = $1 AND fleet_company_id = $2`,
    [id, fid]
  );
  if (!rule) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const logs = await query(
    `SELECT l.id, l.evaluated_at, l.result, l.context_snapshot,
            d.full_name AS driver_name, v.plate AS vehicle_plate,
            s.name AS station_name
     FROM velocity_rule_log l
     LEFT JOIN drivers  d ON d.id = l.driver_id
     LEFT JOIN vehicles v ON v.id = l.vehicle_id
     LEFT JOIN stations s ON s.id = l.station_id
     WHERE l.rule_id = $1
     ORDER BY l.evaluated_at DESC
     LIMIT 20`,
    [id]
  );

  return NextResponse.json({ rule, logs });
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const session = await auth();
  if (!session?.user || session.user.role !== "FLEET_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const { id } = await params;

  const exists = await queryOne(
    `SELECT id FROM velocity_rules WHERE id = $1 AND fleet_company_id = $2`,
    [id, fid]
  );
  if (!exists) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await request.json();
  const fields: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  const allowed = [
    "name", "description", "rule_type", "preset_key", "scope",
    "target_driver_ids", "target_vehicle_ids", "action", "priority",
    "is_active", "is_archived", "effective_from", "effective_until",
  ];

  for (const key of allowed) {
    if (key in body) {
      fields.push(`${key} = $${idx++}`);
      values.push(key === "conditions" ? JSON.stringify(body[key]) : body[key]);
    }
  }
  if ("conditions" in body) {
    fields.push(`conditions = $${idx++}`);
    values.push(JSON.stringify(body.conditions));
  }

  if (fields.length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  fields.push(`last_modified_by = $${idx++}`, `updated_at = now()`);
  values.push(session.user.id, id, fid);

  await query(
    `UPDATE velocity_rules SET ${fields.join(", ")}
     WHERE id = $${idx++} AND fleet_company_id = $${idx}`,
    values
  );

  invalidateRuleCache(fid);
  return NextResponse.json({ ok: true });
}

// Archive instead of hard-delete — rule can be restored via PATCH is_archived=false
export async function DELETE(_req: NextRequest, { params }: Params) {
  const session = await auth();
  if (!session?.user || session.user.role !== "FLEET_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const { id } = await params;

  const result = await query(
    `UPDATE velocity_rules
     SET is_archived = true, is_active = false, updated_at = now(), last_modified_by = $1
     WHERE id = $2 AND fleet_company_id = $3
     RETURNING id`,
    [session.user.id, id, fid]
  );
  if (result.length === 0) return NextResponse.json({ error: "Not found" }, { status: 404 });

  invalidateRuleCache(fid);
  return NextResponse.json({ ok: true });
}
