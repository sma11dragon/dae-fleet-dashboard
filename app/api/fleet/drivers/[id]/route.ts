import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Context) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const driver = await queryOne<{
    id: string; full_name: string; ic_number: string; phone: string; email: string | null;
    license_no: string | null; license_expiry: string | null; status: string;
    daily_limit_myr: string; daily_limit_liters: string; allowed_fuel_types: string;
    benchmark_score: number | null; created_at: string;
    assigned_plate: string | null; assigned_vehicle_id: string | null;
  }>(
    `SELECT d.id, d.full_name, d.ic_number, d.phone, d.email,
            d.license_no, d.license_expiry, d.status,
            d.daily_limit_myr, d.daily_limit_liters, d.allowed_fuel_types,
            d.benchmark_score, d.created_at,
            v.plate AS assigned_plate,
            v.id    AS assigned_vehicle_id
     FROM drivers d
     LEFT JOIN vehicles v ON v.driver_id = d.id AND v.status != 'offline'
     WHERE d.id = $1 AND d.fleet_company_id = $2`,
    [id, fid]
  );
  if (!driver) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const transactions = await query<{
    id: string; fueled_at: string; plate: string | null; station_name: string | null;
    fuel_type: string; liters: string; total_myr: string; is_anomaly: boolean;
    anomaly_reason: string | null; subsidy_eligible: boolean;
  }>(
    `SELECT t.id, t.fueled_at, v.plate, s.name AS station_name,
            t.fuel_type, t.liters, t.total_myr,
            t.is_anomaly, t.anomaly_reason, t.subsidy_eligible
     FROM transactions t
     LEFT JOIN vehicles v ON v.id = t.vehicle_id
     LEFT JOIN stations s ON s.id = t.station_id
     WHERE t.driver_id = $1
     ORDER BY t.fueled_at DESC
     LIMIT 20`,
    [id]
  );

  const stats = await queryOne<{
    tx_count: string; total_myr: string; avg_myr: string; this_month_myr: string;
  }>(
    `SELECT COUNT(*)::text AS tx_count,
            COALESCE(SUM(total_myr), 0)::text AS total_myr,
            COALESCE(AVG(total_myr), 0)::text AS avg_myr,
            COALESCE(SUM(CASE WHEN date_trunc('month', fueled_at) = date_trunc('month', now())
                         THEN total_myr END), 0)::text AS this_month_myr
     FROM transactions
     WHERE driver_id = $1`,
    [id]
  );

  return NextResponse.json({ driver, transactions, stats });
}

export async function PATCH(req: NextRequest, { params }: Context) {
  const { id } = await params;
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const body = await req.json() as Partial<{
    full_name: string; phone: string; email: string; status: string;
    daily_limit_myr: number; daily_limit_liters: number; allowed_fuel_types: string[];
  }>;

  const sets: string[] = [];
  const vals: unknown[] = [];

  if (body.full_name           !== undefined) { sets.push(`full_name = $${vals.length + 1}`);           vals.push(body.full_name); }
  if (body.phone               !== undefined) { sets.push(`phone = $${vals.length + 1}`);               vals.push(body.phone); }
  if (body.email               !== undefined) { sets.push(`email = $${vals.length + 1}`);               vals.push(body.email || null); }
  if (body.status              !== undefined) { sets.push(`status = $${vals.length + 1}`);              vals.push(body.status); }
  if (body.daily_limit_myr    !== undefined) { sets.push(`daily_limit_myr = $${vals.length + 1}`);     vals.push(body.daily_limit_myr); }
  if (body.daily_limit_liters !== undefined) { sets.push(`daily_limit_liters = $${vals.length + 1}`);  vals.push(body.daily_limit_liters); }
  if (body.allowed_fuel_types !== undefined) {
    sets.push(`allowed_fuel_types = $${vals.length + 1}::fuel_type[]`);
    vals.push(`{${body.allowed_fuel_types.join(",")}}`);
  }

  if (sets.length === 0) return NextResponse.json({ error: "Nothing to update" }, { status: 400 });

  sets.push(`updated_at = now()`);
  const idIdx  = vals.length + 1;
  const fidIdx = vals.length + 2;
  vals.push(id, fid);

  await queryOne(
    `UPDATE drivers SET ${sets.join(", ")} WHERE id = $${idIdx} AND fleet_company_id = $${fidIdx} RETURNING id`,
    vals
  );

  return NextResponse.json({ ok: true });
}
