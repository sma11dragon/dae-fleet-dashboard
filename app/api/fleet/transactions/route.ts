import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const { searchParams } = new URL(req.url);
  const search    = searchParams.get("search")    ?? "";
  const startDate = searchParams.get("startDate") ?? "";
  const endDate   = searchParams.get("endDate")   ?? "";
  const fuelType  = searchParams.get("fuelType")  ?? "";
  const status    = searchParams.get("status")    ?? "";
  const vehicleId = searchParams.get("vehicleId") ?? "";
  const limit     = Math.min(parseInt(searchParams.get("limit")  ?? "50"), 5000);
  const offset    = parseInt(searchParams.get("offset") ?? "0");

  // Build dynamic conditions
  const conditions: string[] = ["t.fleet_company_id = $1"];
  const params: unknown[] = [fid];

  function add(cond: string, val: unknown) {
    params.push(val);
    conditions.push(cond.replace("?", `$${params.length}`));
  }

  if (search)    add("(v.plate ILIKE '%' || ? || '%' OR d.full_name ILIKE '%' || ? || '%' OR s.name ILIKE '%' || ? || '%')", search);
  if (startDate) add("t.fueled_at >= ?::date", startDate);
  if (endDate)   add("t.fueled_at < ?::date + interval '1 day'", endDate);
  if (fuelType)  add("t.fuel_type = ?::fuel_type", fuelType);
  if (status)    add("t.status = ?::transaction_status", status);
  if (vehicleId) add("t.vehicle_id = ?::uuid", vehicleId);

  const where = conditions.join(" AND ");

  // For the search param we added it once but used ? three times — fix by using numbered params properly
  // Rebuild conditions properly for multi-use of the same param
  const conditionsSafe: string[] = ["t.fleet_company_id = $1"];
  const paramsSafe: unknown[] = [fid];

  if (search) {
    const i = paramsSafe.length + 1;
    conditionsSafe.push(`(v.plate ILIKE '%' || $${i} || '%' OR d.full_name ILIKE '%' || $${i} || '%' OR s.name ILIKE '%' || $${i} || '%')`);
    paramsSafe.push(search);
  }
  if (startDate) { conditionsSafe.push(`t.fueled_at >= $${paramsSafe.length + 1}::date`);                            paramsSafe.push(startDate); }
  if (endDate)   { conditionsSafe.push(`t.fueled_at < $${paramsSafe.length + 1}::date + interval '1 day'`);          paramsSafe.push(endDate); }
  if (fuelType)  { conditionsSafe.push(`t.fuel_type = $${paramsSafe.length + 1}::fuel_type`);                        paramsSafe.push(fuelType); }
  if (status)    { conditionsSafe.push(`t.status = $${paramsSafe.length + 1}::transaction_status`);                  paramsSafe.push(status); }
  if (vehicleId) { conditionsSafe.push(`t.vehicle_id = $${paramsSafe.length + 1}::uuid`);                            paramsSafe.push(vehicleId); }

  void where; // suppress unused var from first attempt above

  const whereSafe = conditionsSafe.join(" AND ");

  const countRow = await queryOne<{ total: string }>(
    `SELECT COUNT(*)::text AS total
     FROM transactions t
     LEFT JOIN vehicles v ON v.id = t.vehicle_id
     LEFT JOIN drivers  d ON d.id = t.driver_id
     LEFT JOIN stations s ON s.id = t.station_id
     WHERE ${whereSafe}`,
    paramsSafe
  );

  const limitIdx  = paramsSafe.length + 1;
  const offsetIdx = paramsSafe.length + 2;
  const rows = await query<{
    id: string; fueled_at: string; plate: string | null; driver_name: string | null;
    station_name: string | null; fuel_type: string; liters: string; unit_price_myr: string;
    total_myr: string; payment_method: string; status: string; subsidy_eligible: boolean;
    odometer_km: string | null; is_anomaly: boolean; anomaly_reason: string | null;
    receipt_no: string | null;
  }>(
    `SELECT
       t.id, t.fueled_at,
       v.plate,
       d.full_name      AS driver_name,
       s.name           AS station_name,
       t.fuel_type, t.liters, t.unit_price_myr, t.total_myr,
       t.payment_method, t.status,
       t.subsidy_eligible, t.odometer_km,
       t.is_anomaly, t.anomaly_reason, t.receipt_no
     FROM transactions t
     LEFT JOIN vehicles v ON v.id = t.vehicle_id
     LEFT JOIN drivers  d ON d.id = t.driver_id
     LEFT JOIN stations s ON s.id = t.station_id
     WHERE ${whereSafe}
     ORDER BY t.fueled_at DESC
     LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    [...paramsSafe, limit, offset]
  );

  return NextResponse.json({
    transactions: rows,
    total: parseInt(countRow?.total ?? "0"),
    limit,
    offset,
  });
}
