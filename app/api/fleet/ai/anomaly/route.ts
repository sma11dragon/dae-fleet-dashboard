import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query } from "@/lib/db";

interface TxRow {
  id: string;
  vehicle_id: string;
  driver_id: string;
  plate: string;
  driver_name: string;
  total_myr: string;
  liters: string;
  fueled_at: string;
  fleet_company_id: string;
}

export async function POST(req: NextRequest) {
  void req;
  const session = await auth();
  if (!session?.user || session.user.role !== "FLEET_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  // Get last 30 days of transactions
  const transactions = await query<TxRow>(
    `SELECT t.id, t.vehicle_id, t.driver_id, v.plate, d.full_name AS driver_name,
            t.total_myr, t.liters, t.fueled_at, t.fleet_company_id
     FROM transactions t
     LEFT JOIN vehicles v ON v.id = t.vehicle_id
     LEFT JOIN drivers  d ON d.id = t.driver_id
     WHERE t.fleet_company_id = $1
       AND t.fueled_at >= now() - interval '30 days'
     ORDER BY t.fueled_at DESC`,
    [fid]
  );

  if (transactions.length === 0) {
    return NextResponse.json({ flagged: 0, message: "No transactions to scan" });
  }

  // Compute stats per vehicle
  const vehicleAmounts: Record<string, number[]> = {};
  for (const tx of transactions) {
    const vid = tx.vehicle_id;
    if (!vehicleAmounts[vid]) vehicleAmounts[vid] = [];
    vehicleAmounts[vid].push(Number(tx.total_myr));
  }

  function mean(arr: number[]) { return arr.reduce((a, b) => a + b, 0) / arr.length; }
  function std(arr: number[]) {
    const m = mean(arr);
    return Math.sqrt(arr.reduce((s, x) => s + (x - m) ** 2, 0) / arr.length);
  }

  const anomalies: { txId: string; reason: string; plate: string; driverName: string; amount: number }[] = [];

  // Rule 1: amount > mean + 2.5 * std for the vehicle (need at least 5 samples)
  for (const tx of transactions) {
    const arr = vehicleAmounts[tx.vehicle_id] ?? [];
    if (arr.length >= 5) {
      const m = mean(arr);
      const s = std(arr);
      const amount = Number(tx.total_myr);
      if (s > 0 && amount > m + 2.5 * s) {
        anomalies.push({
          txId: tx.id,
          plate: tx.plate,
          driverName: tx.driver_name,
          amount,
          reason: `Amount RM ${amount.toFixed(2)} is ${(amount / m).toFixed(1)}× above this vehicle's 30-day average`,
        });
      }
    }
  }

  // Rule 2: same vehicle fueled twice within 2 hours
  const byVehicle: Record<string, TxRow[]> = {};
  for (const tx of transactions) {
    if (!byVehicle[tx.vehicle_id]) byVehicle[tx.vehicle_id] = [];
    byVehicle[tx.vehicle_id].push(tx);
  }

  const flaggedIds = new Set(anomalies.map(a => a.txId));

  for (const txs of Object.values(byVehicle)) {
    const sorted = [...txs].sort((a, b) => new Date(a.fueled_at).getTime() - new Date(b.fueled_at).getTime());
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      const diffMs = new Date(curr.fueled_at).getTime() - new Date(prev.fueled_at).getTime();
      const diffMin = diffMs / 60000;
      if (diffMin < 120 && !flaggedIds.has(curr.id)) {
        flaggedIds.add(curr.id);
        anomalies.push({
          txId: curr.id,
          plate: curr.plate,
          driverName: curr.driver_name,
          amount: Number(curr.total_myr),
          reason: `Vehicle fueled again ${Math.round(diffMin)} minutes after previous fill — possible card sharing`,
        });
      }
    }
  }

  if (anomalies.length === 0) {
    return NextResponse.json({ flagged: 0, message: "No anomalies detected" });
  }

  // Mark transactions as anomalies and create alerts
  let inserted = 0;
  for (const a of anomalies) {
    await query(
      `UPDATE transactions SET is_anomaly = true, anomaly_reason = $1 WHERE id = $2`,
      [a.reason, a.txId]
    );

    // Upsert alert (skip if identical alert already exists)
    const existing = await query<{ id: string }>(
      `SELECT id FROM alerts WHERE entity_id = $1::uuid AND category = 'anomaly' AND fleet_company_id = $2`,
      [a.txId, fid]
    );

    if (existing.length === 0) {
      await query(
        `INSERT INTO alerts (fleet_company_id, severity, category, title, message, entity_type, entity_id, ai_reason)
         VALUES ($1, 'warning', 'anomaly', $2, $3, 'transaction', $4::uuid, $5)`,
        [
          fid,
          `Anomalous transaction — ${a.plate}`,
          `Driver ${a.driverName} fueled RM ${a.amount.toFixed(2)} on vehicle ${a.plate}. ${a.reason}.`,
          a.txId,
          a.reason,
        ]
      );
      inserted++;
    }
  }

  return NextResponse.json({ flagged: anomalies.length, alertsCreated: inserted });
}
