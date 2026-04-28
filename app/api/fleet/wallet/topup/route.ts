import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import pool from "@/lib/db";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user || session.user.role !== "FLEET_ADMIN") {
    return NextResponse.json({ error: "Forbidden — only FLEET_ADMIN can top up" }, { status: 403 });
  }

  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const body = await req.json();
  const amount = parseFloat(body.amount_myr);

  if (isNaN(amount) || amount <= 0) {
    return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
  }
  if (amount > 500_000) {
    return NextResponse.json({ error: "Amount exceeds single top-up limit (MYR 500,000)" }, { status: 400 });
  }

  const reference = typeof body.reference === "string" ? body.reference.trim() || null : null;
  const note      = typeof body.note      === "string" ? body.note.trim()      || null : null;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const walletRes = await client.query<{ id: string; balance_myr: string }>(
      `SELECT id, balance_myr FROM wallet_accounts WHERE fleet_company_id = $1 FOR UPDATE`,
      [fid]
    );
    const wallet = walletRes.rows[0];
    if (!wallet) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Wallet not found" }, { status: 404 });
    }

    const newBalance = parseFloat(wallet.balance_myr) + amount;

    await client.query(
      `UPDATE wallet_accounts
       SET balance_myr = $1, last_topup_at = now(), updated_at = now()
       WHERE id = $2`,
      [newBalance, wallet.id]
    );

    const entryRes = await client.query<{ id: string; created_at: string }>(
      `INSERT INTO wallet_ledger (wallet_id, type, amount_myr, balance_after_myr, reference, note)
       VALUES ($1, 'topup', $2, $3, $4, $5) RETURNING id, created_at`,
      [wallet.id, amount, newBalance, reference, note]
    );

    await client.query("COMMIT");

    return NextResponse.json({ success: true, newBalance, entry: entryRes.rows[0] });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Wallet topup error:", err);
    return NextResponse.json({ error: "Top-up failed — please try again" }, { status: 500 });
  } finally {
    client.release();
  }
}
