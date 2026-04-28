import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const [claimed, pending, eligible, rejected, docComplete, atRisk, trend] = await Promise.all([
    // Claimed MTD
    queryOne<{ amount: string; count: string }>(
      `SELECT COALESCE(SUM(amount_myr), 0) AS amount, COUNT(*) AS count
       FROM subsidy_claims
       WHERE fleet_company_id = $1
         AND status = 'claimed'
         AND created_at >= date_trunc('month', now())`,
      [fid]
    ),
    // All pending
    queryOne<{ amount: string; count: string }>(
      `SELECT COALESCE(SUM(amount_myr), 0) AS amount, COUNT(*) AS count
       FROM subsidy_claims
       WHERE fleet_company_id = $1
         AND status = 'pending'`,
      [fid]
    ),
    // Eligible MTD from transactions
    queryOne<{ amount: string }>(
      `SELECT COALESCE(SUM(total_myr * 0.30), 0) AS amount
       FROM transactions
       WHERE fleet_company_id = $1
         AND subsidy_eligible = true
         AND fueled_at >= date_trunc('month', now())`,
      [fid]
    ),
    // Rejected count (all time)
    queryOne<{ count: string }>(
      `SELECT COUNT(*) AS count FROM subsidy_claims
       WHERE fleet_company_id = $1 AND status = 'rejected'`,
      [fid]
    ),
    // Claims with kpdn_ref (documentation completeness)
    queryOne<{ with_ref: string; total: string }>(
      `SELECT
         COUNT(*) FILTER (WHERE kpdn_ref IS NOT NULL AND kpdn_ref != '') AS with_ref,
         COUNT(*) AS total
       FROM subsidy_claims
       WHERE fleet_company_id = $1`,
      [fid]
    ),
    // At-risk: pending claims older than 30 days
    queryOne<{ count: string; amount: string }>(
      `SELECT COUNT(*) AS count, COALESCE(SUM(amount_myr), 0) AS amount
       FROM subsidy_claims
       WHERE fleet_company_id = $1
         AND status = 'pending'
         AND created_at < now() - INTERVAL '30 days'`,
      [fid]
    ),
    // 6-month trend
    query<{ month: string; claimed_amt: string; eligible_amt: string }>(
      `SELECT
         to_char(date_trunc('month', gs.m), 'YYYY-MM') AS month,
         COALESCE(SUM(sc.amount_myr) FILTER (WHERE sc.status = 'claimed'), 0) AS claimed_amt,
         COALESCE(SUM(t.total_myr * 0.30) FILTER (WHERE t.subsidy_eligible = true), 0) AS eligible_amt
       FROM generate_series(
         date_trunc('month', now()) - INTERVAL '5 months',
         date_trunc('month', now()),
         INTERVAL '1 month'
       ) AS gs(m)
       LEFT JOIN subsidy_claims sc
         ON sc.fleet_company_id = $1
         AND date_trunc('month', sc.created_at) = gs.m
       LEFT JOIN transactions t
         ON t.fleet_company_id = $1
         AND date_trunc('month', t.fueled_at) = gs.m
       GROUP BY gs.m
       ORDER BY gs.m`,
      [fid]
    ),
  ]);

  const claimedAmt    = parseFloat(claimed?.amount   ?? "0");
  const eligibleAmt   = parseFloat(eligible?.amount  ?? "0");
  const pendingAmt    = parseFloat(pending?.amount   ?? "0");
  const claimedCount  = parseInt(claimed?.count      ?? "0");
  const pendingCount  = parseInt(pending?.count      ?? "0");
  const rejectedCount = parseInt(rejected?.count     ?? "0");
  const withRef       = parseInt(docComplete?.with_ref ?? "0");
  const totalClaims   = parseInt(docComplete?.total   ?? "0");

  const utilizationPct  = eligibleAmt > 0 ? (claimedAmt / eligibleAmt) * 100 : 0;
  const totalResolved   = claimedCount + rejectedCount;
  const rejectionRate   = totalResolved > 0 ? rejectedCount / totalResolved : 0;
  const docCompleteness = totalClaims  > 0 ? withRef / totalClaims : 1;

  // Compliance score 0-100: utilisation (40) + no-rejection (30) + doc completeness (30)
  const complianceScore = Math.min(100, Math.round(
    Math.min(utilizationPct, 100) * 0.4 +
    (1 - rejectionRate) * 30 +
    docCompleteness * 30
  ));

  const remainingAmt = Math.max(0, eligibleAmt - claimedAmt - pendingAmt);

  return NextResponse.json({
    claimedMtd:      claimedAmt,
    claimedCount,
    pendingAmount:   pendingAmt,
    pendingCount,
    eligibleMtd:     eligibleAmt,
    remainingMtd:    remainingAmt,
    utilizationPct:  Math.round(utilizationPct),
    complianceScore,
    atRiskCount:     parseInt(atRisk?.count  ?? "0"),
    atRiskAmount:    parseFloat(atRisk?.amount ?? "0"),
    trend: (trend ?? []).map((r) => ({
      month:       r.month,
      claimedAmt:  parseFloat(r.claimed_amt),
      eligibleAmt: parseFloat(r.eligible_amt),
    })),
  });
}
