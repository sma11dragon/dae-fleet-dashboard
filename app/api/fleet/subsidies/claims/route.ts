import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const { searchParams } = new URL(request.url);
  const status    = searchParams.get("status")    ?? "";
  const fuelType  = searchParams.get("fuelType")  ?? "";
  const startDate = searchParams.get("startDate") ?? "";
  const endDate   = searchParams.get("endDate")   ?? "";
  const search    = searchParams.get("search")    ?? "";
  const limit     = Math.min(parseInt(searchParams.get("limit")  ?? "20"), 100);
  const offset    = parseInt(searchParams.get("offset") ?? "0");

  const conditions: string[] = ["sc.fleet_company_id = $1"];
  const params: unknown[] = [fid];
  let p = 2;

  if (status) {
    conditions.push(`sc.status = $${p++}`);
    params.push(status);
  }
  if (fuelType) {
    conditions.push(`sc.fuel_type = $${p++}`);
    params.push(fuelType);
  }
  if (startDate) {
    conditions.push(`sc.created_at >= $${p++}`);
    params.push(startDate);
  }
  if (endDate) {
    conditions.push(`sc.created_at < ($${p++}::date + INTERVAL '1 day')`);
    params.push(endDate);
  }
  if (search) {
    conditions.push(`(v.plate ILIKE $${p} OR d.full_name ILIKE $${p} OR sc.kpdn_ref ILIKE $${p} OR t.receipt_no ILIKE $${p})`);
    params.push(`%${search}%`);
    p++;
  }

  const where = conditions.join(" AND ");

  const baseSelect = `
    FROM subsidy_claims sc
    JOIN vehicles    v  ON v.id  = sc.vehicle_id
    JOIN drivers     d  ON d.id  = sc.driver_id
    JOIN transactions t ON t.id  = sc.transaction_id
    LEFT JOIN stations s ON s.id = t.station_id
    WHERE ${where}
  `;

  const [totalRow, rows] = await Promise.all([
    queryOne<{ total: string }>(
      `SELECT COUNT(*) AS total ${baseSelect}`,
      params
    ),
    query<{
      id: string;
      status: string;
      fuel_type: string;
      liters_claimed: string;
      subsidy_rate_myr: string;
      amount_myr: string;
      kpdn_ref: string | null;
      submitted_at: string | null;
      approved_at: string | null;
      rejected_reason: string | null;
      created_at: string;
      vehicle_plate: string;
      driver_name: string;
      driver_ic: string;
      receipt_no: string | null;
      station_name: string | null;
      fueled_at: string;
    }>(
      `SELECT
         sc.id, sc.status, sc.fuel_type, sc.liters_claimed, sc.subsidy_rate_myr, sc.amount_myr,
         sc.kpdn_ref, sc.submitted_at, sc.approved_at, sc.rejected_reason, sc.created_at,
         v.plate  AS vehicle_plate,
         d.full_name AS driver_name,
         d.ic_number AS driver_ic,
         t.receipt_no,
         s.name  AS station_name,
         t.fueled_at
       ${baseSelect}
       ORDER BY sc.created_at DESC
       LIMIT $${p} OFFSET $${p + 1}`,
      [...params, limit, offset]
    ),
  ]);

  return NextResponse.json({
    claims: rows,
    total:  parseInt(totalRow?.total ?? "0"),
  });
}
