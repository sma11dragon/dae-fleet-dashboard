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
    month_label: string;
    spend: string;
    subsidy: string;
  }>(
    `SELECT
       to_char(date_trunc('month', t.fueled_at), 'Mon ''YY') AS month_label,
       COALESCE(SUM(t.total_myr), 0)                         AS spend,
       COALESCE(SUM(sc.amount_myr), 0)                       AS subsidy
     FROM transactions t
     JOIN fleet_companies fc ON fc.id = t.fleet_company_id
     LEFT JOIN subsidy_claims sc
       ON  sc.transaction_id  = t.id
       AND sc.status          = 'claimed'
     WHERE fc.fuel_company_id = $1
       AND t.fueled_at >= date_trunc('month', now()) - interval '5 months'
     GROUP BY date_trunc('month', t.fueled_at)
     ORDER BY date_trunc('month', t.fueled_at) ASC`,
    [cid]
  );

  return NextResponse.json({
    chart: rows.map((r) => ({
      month:   r.month_label,
      spend:   parseFloat(r.spend),
      subsidy: parseFloat(r.subsidy),
    })),
  });
}
