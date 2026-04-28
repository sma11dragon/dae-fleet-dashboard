import { NextRequest, NextResponse } from "next/server";
import pool from "@/lib/db";

// FPX / DuitNow / TnG payment gateway callbacks
export async function POST(req: NextRequest) {
  const payload = await req.json();
  const { gateway, gatewayRef, transactionId, amountMyr, status } = payload;

  await pool.query(
    `INSERT INTO payment_gateway_log (transaction_id, gateway, gateway_ref, amount_myr, status, response)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [transactionId ?? null, gateway ?? "unknown", gatewayRef ?? null, amountMyr ?? 0, status ?? "pending", payload]
  );

  if (transactionId && status === "success") {
    await pool.query(
      `UPDATE transactions SET status='approved' WHERE id=$1 AND status='pending'`,
      [transactionId]
    );
  }

  return NextResponse.json({ received: true }, { status: 200 });
}
