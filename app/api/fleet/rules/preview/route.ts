import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { query } from "@/lib/db";
import { TransactionContext } from "@/lib/rule-engine";

// Re-export the internal evaluator via a thin wrapper so we can call it here.
// evalCondition is not exported from rule-engine — we inline a compatible version.
function evalCondition(
  cond: { operator: string; field?: string; value?: unknown; conditions?: unknown[] },
  ctx: TransactionContext
): boolean {
  // delegate to the same logic via evaluateRules would be circular; re-implement leaf only
  // We import the full evaluator indirectly by using evaluateRules with a temp rule.
  // Instead, just use the exported evaluator once we expose it.
  // For now, inline a lightweight version sufficient for preview dry-run.
  if (cond.conditions && cond.conditions.length > 0) {
    const children = cond.conditions as typeof cond[];
    if (cond.operator === "OR") return children.some((c) => evalCondition(c, ctx));
    return children.every((c) => evalCondition(c, ctx));
  }

  const { field, operator, value } = cond;
  if (!field) return true;

  const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  const ctxMin = ctx.timestamp.getHours() * 60 + ctx.timestamp.getMinutes();

  if (field === "time_of_day") {
    if (operator === "BEFORE")  return ctxMin < toMin(value as string);
    if (operator === "AFTER")   return ctxMin > toMin(value as string);
    if (operator === "BETWEEN") {
      const [s, e] = (value as string[]).map(toMin);
      return s > e ? ctxMin >= s || ctxMin <= e : ctxMin >= s && ctxMin <= e;
    }
    if (operator === "NOT_BETWEEN") {
      const [s, e] = (value as string[]).map(toMin);
      return s > e ? ctxMin < s && ctxMin > e : ctxMin < s || ctxMin > e;
    }
    return false;
  }

  const map: Record<string, unknown> = {
    station_id: ctx.stationId, station_brand: ctx.stationBrand,
    fuel_type: ctx.fuelType, payment_method: ctx.paymentMethod,
    txn_amount: ctx.amountMYR, txn_volume_litres: ctx.litres,
    txn_count_today: ctx.txnCountToday ?? 0,
  };
  const actual = map[field];
  if (actual === undefined || actual === null) return false;

  switch (operator) {
    case "EQ":    return actual === value;
    case "NEQ":   return actual !== value;
    case "GT":    return (actual as number) > (value as number);
    case "GTE":   return (actual as number) >= (value as number);
    case "LT":    return (actual as number) < (value as number);
    case "LTE":   return (actual as number) <= (value as number);
    case "IN":    return (value as unknown[]).includes(actual);
    case "NOT_IN":return !(value as unknown[]).includes(actual);
    default:      return false;
  }
}

export async function POST(request: NextRequest) {
  const session = await auth();
  if (!session?.user || !["FLEET_ADMIN", "FLEET_MANAGER"].includes(session.user.role ?? "")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const fid = session.user.fleetCompanyId;
  if (!fid) return NextResponse.json({ error: "No fleet company" }, { status: 400 });

  const body = await request.json();
  const { conditions, action = "DENY" } = body;
  if (!conditions) return NextResponse.json({ error: "conditions required" }, { status: 400 });

  // Fetch last 50 transactions for this fleet
  const txns = await query<{
    id: string;
    driver_id: string;
    vehicle_id: string;
    station_id: string | null;
    fuel_type: string | null;
    liters: string;
    total_myr: string;
    payment_method: string | null;
    fueled_at: string;
    driver_name: string | null;
    vehicle_plate: string | null;
  }>(
    `SELECT t.id, t.driver_id, t.vehicle_id, t.station_id,
            t.fuel_type, t.liters, t.total_myr, t.payment_method, t.fueled_at,
            d.full_name AS driver_name, v.plate AS vehicle_plate
     FROM transactions t
     LEFT JOIN drivers  d ON d.id = t.driver_id
     LEFT JOIN vehicles v ON v.id = t.vehicle_id
     WHERE t.fleet_company_id = $1
     ORDER BY t.fueled_at DESC
     LIMIT 50`,
    [fid]
  );

  const affected: typeof txns = [];
  for (const txn of txns) {
    const ctx: TransactionContext = {
      driverId:    txn.driver_id,
      vehicleId:   txn.vehicle_id,
      stationId:   txn.station_id ?? "",
      fuelType:    txn.fuel_type ?? undefined,
      paymentMethod: txn.payment_method ?? undefined,
      amountMYR:   parseFloat(txn.total_myr),
      litres:      parseFloat(txn.liters),
      timestamp:   new Date(txn.fueled_at),
    };
    if (evalCondition(conditions, ctx)) affected.push(txn);
  }

  const wouldBlock = action === "DENY" ? affected.length : 0;
  const wouldWarn  = action === "WARN" ? affected.length : 0;

  return NextResponse.json({
    wouldBlock,
    wouldWarn,
    totalSampled: txns.length,
    transactions: affected.slice(0, 10),
  });
}
