import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user || session.user.role !== "COMPANY_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const cid = session.user.companyId;
  if (!cid) return NextResponse.json({ error: "No company" }, { status: 400 });

  const rows = await query<{
    id: string;
    name: string;
    status: string;
    registration_no: string | null;
    credit_limit_myr: string;
    vehicle_count: string;
    active_drivers: string;
    spend_mtd: string;
    spend_last_month: string;
  }>(
    `SELECT
       fc.id,
       fc.name,
       fc.status,
       fc.registration_no,
       fc.credit_limit_myr,
       COUNT(DISTINCT v.id)                                        AS vehicle_count,
       COUNT(DISTINCT d.id) FILTER (WHERE d.status = 'active')    AS active_drivers,
       COALESCE(SUM(t.total_myr) FILTER (
         WHERE t.fueled_at >= date_trunc('month', now())
       ), 0)                                                       AS spend_mtd,
       COALESCE(SUM(t.total_myr) FILTER (
         WHERE t.fueled_at >= date_trunc('month', now()) - interval '1 month'
           AND t.fueled_at <  date_trunc('month', now())
       ), 0)                                                       AS spend_last_month
     FROM fleet_companies fc
     LEFT JOIN vehicles    v ON v.fleet_company_id = fc.id
     LEFT JOIN drivers     d ON d.fleet_company_id = fc.id
     LEFT JOIN transactions t ON t.fleet_company_id = fc.id
     WHERE fc.fuel_company_id = $1
     GROUP BY fc.id
     ORDER BY fc.name`,
    [cid]
  );

  return NextResponse.json({ fleets: rows });
}
