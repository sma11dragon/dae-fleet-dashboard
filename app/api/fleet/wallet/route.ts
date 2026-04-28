import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { queryOne, query } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const [wallet, recentLedger, spendByDay] = await Promise.all([
    queryOne<{
      id: string;
      balance_myr: string;
      credit_limit_myr: string;
      low_balance_alert: string;
      last_topup_at: string | null;
    }>(
      `SELECT id, balance_myr, credit_limit_myr, low_balance_alert, last_topup_at
       FROM wallet_accounts WHERE fleet_company_id = $1`,
      [fid]
    ),
    query<{ id: string; type: string; amount_myr: string; note: string | null; created_at: string }>(
      `SELECT wl.id, wl.type, wl.amount_myr, wl.note, wl.created_at
       FROM wallet_ledger wl
       JOIN wallet_accounts wa ON wa.id = wl.wallet_id
       WHERE wa.fleet_company_id = $1
       ORDER BY wl.created_at DESC
       LIMIT 5`,
      [fid]
    ),
    query<{ day: string; amount: string }>(
      `WITH days AS (
         SELECT generate_series(
           (now() - interval '29 days')::date,
           now()::date,
           interval '1 day'
         )::date AS day
       ),
       debits AS (
         SELECT wl.created_at::date AS day, SUM(wl.amount_myr) AS total
         FROM wallet_ledger wl
         JOIN wallet_accounts wa ON wa.id = wl.wallet_id
         WHERE wa.fleet_company_id = $1
           AND wl.type = 'debit'
           AND wl.created_at >= now() - interval '30 days'
         GROUP BY 1
       )
       SELECT days.day::text AS day, COALESCE(debits.total, 0)::text AS amount
       FROM days
       LEFT JOIN debits ON debits.day = days.day
       ORDER BY days.day`,
      [fid]
    ),
  ]);

  return NextResponse.json({ wallet, recentLedger, spendByDay });
}
