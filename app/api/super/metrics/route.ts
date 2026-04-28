import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { queryOne } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const [companies, fleets, txToday, revenue] = await Promise.all([
    queryOne<{ total: string; active: string; pending: string; suspended: string }>(
      `SELECT
         COUNT(*)                                              AS total,
         COUNT(*) FILTER (WHERE status = 'active')            AS active,
         COUNT(*) FILTER (WHERE status = 'pending')           AS pending,
         COUNT(*) FILTER (WHERE status = 'suspended')         AS suspended
       FROM companies`
    ),
    queryOne<{ total: string; active: string }>(
      `SELECT
         COUNT(*)                                              AS total,
         COUNT(*) FILTER (WHERE status = 'active')            AS active
       FROM fleet_companies`
    ),
    queryOne<{ count: string; total_myr: string }>(
      `SELECT COUNT(*) AS count, COALESCE(SUM(total_myr), 0) AS total_myr
       FROM transactions
       WHERE fueled_at >= CURRENT_DATE`
    ),
    queryOne<{ this_month: string; last_month: string }>(
      `SELECT
         COALESCE(SUM(total_myr) FILTER (
           WHERE fueled_at >= date_trunc('month', now())
         ), 0) AS this_month,
         COALESCE(SUM(total_myr) FILTER (
           WHERE fueled_at >= date_trunc('month', now()) - interval '1 month'
             AND fueled_at <  date_trunc('month', now())
         ), 0) AS last_month
       FROM transactions`
    ),
  ]);

  const thisMonth = parseFloat(revenue?.this_month ?? "0");
  const lastMonth = parseFloat(revenue?.last_month ?? "0");
  const revenueChange = lastMonth > 0
    ? Math.round(((thisMonth - lastMonth) / lastMonth) * 100)
    : 0;

  return NextResponse.json({
    totalCompanies:   parseInt(companies?.total ?? "0"),
    activeCompanies:  parseInt(companies?.active ?? "0"),
    pendingCompanies: parseInt(companies?.pending ?? "0"),
    suspendedCompanies: parseInt(companies?.suspended ?? "0"),
    activeFleets:     parseInt(fleets?.active ?? "0"),
    totalFleets:      parseInt(fleets?.total ?? "0"),
    txToday:          parseInt(txToday?.count ?? "0"),
    txTodayMyr:       parseFloat(txToday?.total_myr ?? "0"),
    revenueThisMonth: thisMonth,
    revenueChange,
  });
}
