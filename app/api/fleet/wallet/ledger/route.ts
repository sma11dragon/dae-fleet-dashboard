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
  const type      = searchParams.get("type")      ?? "";
  const startDate = searchParams.get("startDate") ?? "";
  const endDate   = searchParams.get("endDate")   ?? "";
  const limit     = Math.min(parseInt(searchParams.get("limit")  ?? "20"), 200);
  const offset    = parseInt(searchParams.get("offset") ?? "0");

  const conditions: string[] = ["wa.fleet_company_id = $1"];
  const params: unknown[]    = [fid];

  if (type)      { conditions.push(`wl.type = $${params.length + 1}::ledger_type`); params.push(type); }
  if (startDate) { conditions.push(`wl.created_at >= $${params.length + 1}::date`); params.push(startDate); }
  if (endDate)   { conditions.push(`wl.created_at < $${params.length + 1}::date + interval '1 day'`); params.push(endDate); }

  const where = conditions.join(" AND ");

  const [countRow, rows] = await Promise.all([
    queryOne<{ total: string }>(
      `SELECT COUNT(*)::text AS total
       FROM wallet_ledger wl
       JOIN wallet_accounts wa ON wa.id = wl.wallet_id
       WHERE ${where}`,
      params
    ),
    query<{
      id: string; type: string; amount_myr: string; balance_after_myr: string;
      reference: string | null; note: string | null; created_at: string;
    }>(
      `SELECT wl.id, wl.type, wl.amount_myr, wl.balance_after_myr, wl.reference, wl.note, wl.created_at
       FROM wallet_ledger wl
       JOIN wallet_accounts wa ON wa.id = wl.wallet_id
       WHERE ${where}
       ORDER BY wl.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset]
    ),
  ]);

  return NextResponse.json({
    ledger: rows,
    total: parseInt(countRow?.total ?? "0"),
    limit,
    offset,
  });
}
