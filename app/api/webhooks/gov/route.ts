import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

// KPDN / LHDN government API callbacks (subsidy approvals, rejections)
export async function POST(req: NextRequest) {
  const payload = await req.json();
  const { kpdnRef, claimId, status, rejectedReason } = payload;

  if (!claimId) return NextResponse.json({ error: "claimId required" }, { status: 400 });

  await pool.query(
    `UPDATE subsidy_claims
     SET status=$1, kpdn_ref=$2, approved_at=CASE WHEN $1='claimed' THEN now() ELSE NULL END,
         rejected_reason=$3, updated_at=now()
     WHERE id=$4`,
    [status ?? "pending", kpdnRef ?? null, rejectedReason ?? null, claimId]
  );

  await pool.query(
    `INSERT INTO subsidy_api_log (claim_id, endpoint, method, response, status_code)
     VALUES ($1, '/webhooks/gov', 'POST', $2, 200)`,
    [claimId, payload]
  );

  return NextResponse.json({ received: true }, { status: 200 });
}
