import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { queryOne } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const [vehicles, drivers, spendToday, violations] = await Promise.all([
    queryOne<{ total: string; active: string }>(
      `SELECT COUNT(*) AS total,
              COUNT(*) FILTER (WHERE status = 'active') AS active
       FROM vehicles WHERE fleet_company_id = $1`,
      [fid]
    ),
    queryOne<{ total: string; on_duty: string }>(
      `SELECT COUNT(*) AS total,
              COUNT(*) FILTER (WHERE status = 'active') AS on_duty
       FROM drivers WHERE fleet_company_id = $1`,
      [fid]
    ),
    queryOne<{ spend: string }>(
      `SELECT COALESCE(SUM(total_myr), 0) AS spend
       FROM transactions
       WHERE fleet_company_id = $1
         AND fueled_at >= date_trunc('day', now())`,
      [fid]
    ),
    queryOne<{ count: string }>(
      `SELECT COUNT(*) AS count
       FROM alerts
       WHERE fleet_company_id = $1
         AND category = 'policy'
         AND is_acknowledged = false`,
      [fid]
    ),
  ]);

  return NextResponse.json({
    activeVehicles:  parseInt(vehicles?.active ?? "0"),
    totalVehicles:   parseInt(vehicles?.total  ?? "0"),
    driversOnDuty:   parseInt(drivers?.on_duty ?? "0"),
    totalDrivers:    parseInt(drivers?.total   ?? "0"),
    spendToday:      parseFloat(spendToday?.spend ?? "0"),
    policyViolations: parseInt(violations?.count ?? "0"),
  });
}
