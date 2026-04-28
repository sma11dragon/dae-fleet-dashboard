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
  const type      = searchParams.get("type")      ?? "fuel_summary";
  const startDate = searchParams.get("startDate") ?? "";
  const endDate   = searchParams.get("endDate")   ?? "";

  const dateParams: unknown[] = [fid];
  const startCond = startDate ? `AND t.fueled_at >= $${dateParams.push(startDate) + 0}::date` : "";
  // re-derive indices after possible push above
  const endIdx    = dateParams.length + 1;
  const endCond   = endDate   ? `AND t.fueled_at < $${endIdx}::date + interval '1 day'` : "";
  if (endDate) dateParams.push(endDate);

  let rows: Record<string, unknown>[] = [];

  if (type === "fuel_summary") {
    rows = await query(
      `SELECT v.plate,
              v.make || ' ' || v.model   AS vehicle,
              COUNT(t.id)::int           AS tx_count,
              ROUND(SUM(t.liters), 2)    AS total_liters,
              ROUND(SUM(t.total_myr), 2) AS total_myr,
              ROUND(AVG(t.total_myr), 2) AS avg_per_fill,
              MAX(t.fueled_at)           AS last_transaction
       FROM transactions t
       JOIN vehicles v ON v.id = t.vehicle_id
       WHERE t.fleet_company_id = $1 ${startCond} ${endCond}
       GROUP BY v.id, v.plate, v.make, v.model
       ORDER BY total_myr DESC`,
      dateParams
    );
  } else if (type === "compliance") {
    rows = await query(
      `SELECT t.fueled_at,
              v.plate,
              d.full_name                AS driver_name,
              s.name                     AS station_name,
              t.fuel_type,
              ROUND(t.liters, 2)         AS liters,
              ROUND(t.total_myr, 2)      AS total_myr,
              t.status,
              t.anomaly_reason
       FROM transactions t
       JOIN vehicles v ON v.id = t.vehicle_id
       JOIN drivers  d ON d.id = t.driver_id
       LEFT JOIN stations s ON s.id = t.station_id
       WHERE t.fleet_company_id = $1
         AND (t.is_anomaly = true OR t.status IN ('flagged', 'declined'))
         ${startCond} ${endCond}
       ORDER BY t.fueled_at DESC
       LIMIT 500`,
      dateParams
    );
  } else if (type === "subsidy") {
    const subParams: unknown[] = [fid];
    const subStart = startDate ? `AND sc.created_at >= $${subParams.push(startDate)}::date` : "";
    const subEnd   = endDate   ? `AND sc.created_at < $${subParams.push(endDate)}::date + interval '1 day'` : "";
    rows = await query(
      `SELECT sc.created_at,
              v.plate,
              d.full_name            AS driver_name,
              sc.fuel_type,
              ROUND(sc.liters_claimed, 3) AS liters_claimed,
              ROUND(sc.amount_myr, 2)     AS amount_myr,
              sc.status,
              sc.kpdn_ref,
              sc.submitted_at,
              sc.approved_at
       FROM subsidy_claims sc
       JOIN vehicles v ON v.id = sc.vehicle_id
       JOIN drivers  d ON d.id = sc.driver_id
       WHERE sc.fleet_company_id = $1
         ${subStart} ${subEnd}
       ORDER BY sc.created_at DESC
       LIMIT 500`,
      subParams
    );
  } else if (type === "driver_performance") {
    const dpParams: unknown[] = [fid];
    const dpStart = startDate ? `AND t.fueled_at >= $${dpParams.push(startDate)}::date` : "";
    const dpEnd   = endDate   ? `AND t.fueled_at < $${dpParams.push(endDate)}::date + interval '1 day'` : "";
    rows = await query(
      `SELECT d.full_name,
              d.ic_number,
              COALESCE(d.benchmark_score, 0)          AS benchmark_score,
              COUNT(t.id)::int                         AS tx_count,
              ROUND(COALESCE(SUM(t.total_myr), 0), 2) AS total_myr,
              ROUND(COALESCE(AVG(t.total_myr), 0), 2) AS avg_per_fill,
              SUM(CASE WHEN t.is_anomaly THEN 1 ELSE 0 END)::int AS anomaly_count,
              MAX(t.fueled_at)                         AS last_transaction
       FROM drivers d
       LEFT JOIN transactions t ON t.driver_id = d.id ${dpStart} ${dpEnd}
       WHERE d.fleet_company_id = $1
       GROUP BY d.id, d.full_name, d.ic_number, d.benchmark_score
       ORDER BY total_myr DESC NULLS LAST`,
      dpParams
    );
  }

  return NextResponse.json({ type, rows, count: rows.length });
}
