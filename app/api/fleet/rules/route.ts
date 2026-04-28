import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query } from "@/lib/db";
import { invalidateRuleCache } from "@/lib/rule-engine";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const archived = new URL(request.url).searchParams.get("archived") === "true";

  const rules = await query<{
    id: string;
    name: string;
    description: string | null;
    rule_type: string;
    preset_key: string | null;
    scope: string;
    target_driver_ids: string[] | null;
    target_vehicle_ids: string[] | null;
    conditions: object;
    action: string;
    priority: number;
    is_active: boolean;
    effective_from: string;
    effective_until: string | null;
    created_at: string;
    updated_at: string;
    last_triggered_at: string | null;
    trigger_count: string;
  }>(
    `SELECT r.id, r.name, r.description, r.rule_type, r.preset_key, r.scope,
            r.target_driver_ids, r.target_vehicle_ids, r.conditions, r.action,
            r.priority, r.is_active, r.effective_from, r.effective_until,
            r.created_at, r.updated_at,
            MAX(l.evaluated_at)        AS last_triggered_at,
            COUNT(l.id)::text          AS trigger_count
     FROM velocity_rules r
     LEFT JOIN velocity_rule_log l ON l.rule_id = r.id AND l.result != 'PASS'
     WHERE r.fleet_company_id = $1
       AND r.is_archived = $2
     GROUP BY r.id
     ORDER BY r.priority ASC, r.created_at ASC`,
    [fid, archived]
  );

  return NextResponse.json({ rules });
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== "FLEET_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const body = await request.json();
  const {
    name,
    description,
    rule_type = "custom",
    preset_key,
    scope,
    target_driver_ids,
    target_vehicle_ids,
    conditions,
    action,
    priority = 100,
    effective_from,
    effective_until,
    ai_prompt,
  } = body;

  if (!name || !scope || !conditions || !action) {
    return NextResponse.json({ error: "name, scope, conditions and action are required" }, { status: 400 });
  }

  const rows = await query<{ id: string }>(
    `INSERT INTO velocity_rules
       (fleet_company_id, name, description, rule_type, preset_key, scope,
        target_driver_ids, target_vehicle_ids, conditions, action, priority,
        effective_from, effective_until, created_by, last_modified_by, ai_prompt)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,
             COALESCE($12::timestamptz, now()), $13::timestamptz,
             $14, $14, $15)
     RETURNING id`,
    [
      fid, name, description ?? null, rule_type, preset_key ?? null, scope,
      target_driver_ids ?? null, target_vehicle_ids ?? null,
      JSON.stringify(conditions), action, priority,
      effective_from ?? null, effective_until ?? null,
      session.user.id, ai_prompt ?? null,
    ]
  );

  invalidateRuleCache(fid);

  return NextResponse.json({ rule: { id: rows[0].id } }, { status: 201 });
}
