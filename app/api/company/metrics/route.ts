import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { queryOne } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "COMPANY_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cid = session.user.companyId;
  if (!cid) return NextResponse.json({ error: "No company" }, { status: 400 });

  const [fleets, drivers, spendMtd, spendLastMonth, subsidyMtd] = await Promise.all([
    queryOne<{ total: string; active: string }>(
      `SELECT COUNT(*) AS total,
              COUNT(*) FILTER (WHERE status = 'active') AS active
       FROM fleet_companies WHERE fuel_company_id = $1`,
      [cid]
    ),
    queryOne<{ active: string; total: string }>(
      `SELECT COUNT(*) FILTER (WHERE d.status = 'active') AS active,
              COUNT(*) AS total
       FROM drivers d
       JOIN fleet_companies fc ON fc.id = d.fleet_company_id
       WHERE fc.fuel_company_id = $1`,
      [cid]
    ),
    queryOne<{ spend: string }>(
      `SELECT COALESCE(SUM(t.total_myr), 0) AS spend
       FROM transactions t
       JOIN fleet_companies fc ON fc.id = t.fleet_company_id
       WHERE fc.fuel_company_id = $1
         AND t.fueled_at >= date_trunc('month', now())`,
      [cid]
    ),
    queryOne<{ spend: string }>(
      `SELECT COALESCE(SUM(t.total_myr), 0) AS spend
       FROM transactions t
       JOIN fleet_companies fc ON fc.id = t.fleet_company_id
       WHERE fc.fuel_company_id = $1
         AND t.fueled_at >= date_trunc('month', now()) - interval '1 month'
         AND t.fueled_at <  date_trunc('month', now())`,
      [cid]
    ),
    queryOne<{ claimed: string }>(
      `SELECT COALESCE(SUM(sc.amount_myr), 0) AS claimed
       FROM subsidy_claims sc
       JOIN fleet_companies fc ON fc.id = sc.fleet_company_id
       WHERE fc.fuel_company_id = $1
         AND sc.status = 'claimed'
         AND sc.created_at >= date_trunc('month', now())`,
      [cid]
    ),
  ]);

  const thisMth = parseFloat(spendMtd?.spend ?? "0");
  const lastMth = parseFloat(spendLastMonth?.spend ?? "0");
  const spendChange = lastMth > 0
    ? Math.round(((thisMth - lastMth) / lastMth) * 100)
    : 0;

  return NextResponse.json({
    totalFleets:    parseInt(fleets?.total  ?? "0"),
    activeFleets:   parseInt(fleets?.active ?? "0"),
    activeDrivers:  parseInt(drivers?.active ?? "0"),
    totalDrivers:   parseInt(drivers?.total  ?? "0"),
    spendMtd:       thisMth,
    spendChange,
    subsidyMtd:     parseFloat(subsidyMtd?.claimed ?? "0"),
  });
}
