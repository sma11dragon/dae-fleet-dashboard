import pool from "./db";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface TransactionContext {
  driverId: string;
  vehicleId: string;
  stationId: string | null;
  stationBrand?: string;
  fuelType?: string;
  paymentMethod?: string;
  amountMYR?: number;
  litres?: number;
  timestamp: Date;
  odometer?: number;
  gpsLat?: number;
  gpsLng?: number;
  // resolved at eval time
  txnCountToday?: number;
  cumulativeMYRToday?: number;
  cumulativeMYRMonth?: number;
  minutesSinceLastFuel?: number;
  odometerDeltaSinceLast?: number;
  gpsDistanceFromDepotKm?: number;
  driverAssignmentStatus?: "assigned" | "unassigned";
}

export type RuleAction = "DENY" | "WARN" | "REQUIRE_APPROVAL" | "NOTIFY";

export interface RuleEvaluationResult {
  allowed: boolean | "pending";
  action?: RuleAction;
  ruleId?: string;
  ruleName?: string;
  reason?: string;
  approvalRequestId?: string;
}

interface Condition {
  field?: string;
  operator: string;
  value?: unknown;
  conditions?: Condition[];
}

interface VelocityRule {
  id: string;
  fleet_company_id: string;
  name: string;
  scope: string;
  target_driver_ids: string[] | null;
  target_vehicle_ids: string[] | null;
  conditions: Condition;
  action: RuleAction;
  priority: number;
}

// ─── In-process cache (30-second TTL; Redis would be used in production) ──────

const ruleCache = new Map<string, { rules: VelocityRule[]; expiresAt: number }>();
const CACHE_TTL_MS = 30_000;

export function invalidateRuleCache(fleetCompanyId: string) {
  ruleCache.delete(fleetCompanyId);
}

async function fetchRules(fleetCompanyId: string): Promise<VelocityRule[]> {
  const cached = ruleCache.get(fleetCompanyId);
  if (cached && cached.expiresAt > Date.now()) return cached.rules;

  const { rows } = await pool.query<VelocityRule>(
    `SELECT id, fleet_company_id, name, scope, target_driver_ids,
            target_vehicle_ids, conditions, action, priority
     FROM velocity_rules
     WHERE fleet_company_id = $1
       AND is_active = true
       AND effective_from <= now()
       AND (effective_until IS NULL OR effective_until > now())
     ORDER BY priority ASC`,
    [fleetCompanyId]
  );

  ruleCache.set(fleetCompanyId, { rules: rows, expiresAt: Date.now() + CACHE_TTL_MS });
  return rows;
}

// ─── Condition DSL evaluator ──────────────────────────────────────────────────

function toMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

function contextMinutes(ts: Date): number {
  return ts.getHours() * 60 + ts.getMinutes();
}

function evalLeaf(cond: Condition, ctx: TransactionContext): boolean {
  const { field, operator, value } = cond;
  if (!field) return true;

  // Resolve field value from context
  const fieldMap: Record<string, unknown> = {
    station_id: ctx.stationId,
    station_brand: ctx.stationBrand,
    fuel_type: ctx.fuelType,
    payment_method: ctx.paymentMethod,
    txn_amount: ctx.amountMYR,
    txn_volume_litres: ctx.litres,
    txn_count_today: ctx.txnCountToday ?? 0,
    cumulative_today: ctx.cumulativeMYRToday ?? 0,
    cumulative_month: ctx.cumulativeMYRMonth ?? 0,
    minutes_since_last_fuel: ctx.minutesSinceLastFuel,
    odometer_delta_since_last: ctx.odometerDeltaSinceLast,
    gps_distance_from_depot: ctx.gpsDistanceFromDepotKm,
    driver_assignment_status: ctx.driverAssignmentStatus,
    day_of_week: ctx.timestamp.getDay(), // 0=Sun
    time_of_day: null, // handled specially below
  };

  // time_of_day operators work on HH:MM strings
  if (field === "time_of_day") {
    const ctxMin = contextMinutes(ctx.timestamp);
    if (operator === "BEFORE") return ctxMin < toMinutes(value as string);
    if (operator === "AFTER") return ctxMin > toMinutes(value as string);
    if (operator === "BETWEEN") {
      const [start, end] = value as string[];
      const s = toMinutes(start);
      const e = toMinutes(end);
      // Handle overnight spans (e.g. 23:00–05:00)
      if (s > e) return ctxMin >= s || ctxMin <= e;
      return ctxMin >= s && ctxMin <= e;
    }
    if (operator === "NOT_BETWEEN") {
      const [start, end] = value as string[];
      const s = toMinutes(start);
      const e = toMinutes(end);
      if (s > e) return ctxMin < s && ctxMin > e;
      return ctxMin < s || ctxMin > e;
    }
    return false;
  }

  const actual = fieldMap[field];
  if (actual === undefined || actual === null) return false;

  switch (operator) {
    case "EQ":        return actual === value;
    case "NEQ":       return actual !== value;
    case "GT":        return (actual as number) > (value as number);
    case "GTE":       return (actual as number) >= (value as number);
    case "LT":        return (actual as number) < (value as number);
    case "LTE":       return (actual as number) <= (value as number);
    case "IN":        return (value as unknown[]).includes(actual);
    case "NOT_IN":    return !(value as unknown[]).includes(actual);
    case "BETWEEN": {
      const [lo, hi] = value as number[];
      return (actual as number) >= lo && (actual as number) <= hi;
    }
    case "NOT_BETWEEN": {
      const [lo, hi] = value as number[];
      return (actual as number) < lo || (actual as number) > hi;
    }
    case "is_assigned":     return actual === "assigned";
    case "is_not_assigned": return actual === "unassigned";
    default:          return false;
  }
}

function evalCondition(cond: Condition, ctx: TransactionContext): boolean {
  if (cond.conditions && cond.conditions.length > 0) {
    // Group node (AND / OR)
    if (cond.operator === "OR") {
      return cond.conditions.some((c) => evalCondition(c, ctx));
    }
    // Default: AND
    return cond.conditions.every((c) => evalCondition(c, ctx));
  }
  return evalLeaf(cond, ctx);
}

// ─── Scope filter ─────────────────────────────────────────────────────────────

function scopePriority(scope: string): number {
  switch (scope) {
    case "driver_vehicle_pair": return 1;
    case "driver":              return 2;
    case "vehicle":             return 3;
    case "fleet":               return 4;
    default:                    return 99;
  }
}

function ruleApplies(rule: VelocityRule, ctx: TransactionContext): boolean {
  switch (rule.scope) {
    case "fleet":
      return true;
    case "driver":
      return !rule.target_driver_ids || rule.target_driver_ids.includes(ctx.driverId);
    case "vehicle":
      return !rule.target_vehicle_ids || rule.target_vehicle_ids.includes(ctx.vehicleId);
    case "driver_vehicle_pair":
      return (
        (!rule.target_driver_ids || rule.target_driver_ids.includes(ctx.driverId)) &&
        (!rule.target_vehicle_ids || rule.target_vehicle_ids.includes(ctx.vehicleId))
      );
    default:
      return false;
  }
}

// ─── Audit log ────────────────────────────────────────────────────────────────

async function logEvaluation(
  ctx: TransactionContext,
  ruleId: string | null,
  result: "PASS" | "DENY" | "WARN" | "PENDING_APPROVAL",
  transactionId?: string
) {
  try {
    await pool.query(
      `INSERT INTO velocity_rule_log
         (transaction_id, driver_id, vehicle_id, station_id, rule_id, result, context_snapshot)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        transactionId ?? null,
        ctx.driverId,
        ctx.vehicleId,
        ctx.stationId && ctx.stationId !== "unknown" ? ctx.stationId : null,
        ruleId,
        result,
        JSON.stringify(ctx),
      ]
    );
  } catch {
    // Non-fatal: don't let audit logging break the auth flow
  }
}

// ─── Context counter resolution ──────────────────────────────────────────────

export async function resolveContextCounters(driverId: string): Promise<{
  txnCountToday: number;
  cumulativeMYRToday: number;
  cumulativeMYRMonth: number;
  minutesSinceLastFuel: number | undefined;
}> {
  const { rows } = await pool.query<{
    txn_count_today: string;
    cumulative_today: string;
    cumulative_month: string;
    minutes_since_last: string | null;
  }>(
    `SELECT
       COUNT(*) FILTER (WHERE fueled_at >= CURRENT_DATE)                              AS txn_count_today,
       COALESCE(SUM(total_myr) FILTER (WHERE fueled_at >= CURRENT_DATE), 0)           AS cumulative_today,
       COALESCE(SUM(total_myr) FILTER (WHERE fueled_at >= DATE_TRUNC('month', NOW())), 0) AS cumulative_month,
       EXTRACT(EPOCH FROM (NOW() - MAX(fueled_at))) / 60                               AS minutes_since_last
     FROM transactions
     WHERE driver_id = $1
       AND status != 'declined'`,
    [driverId]
  );
  const row = rows[0];
  return {
    txnCountToday:        parseInt(row.txn_count_today, 10) || 0,
    cumulativeMYRToday:   parseFloat(row.cumulative_today) || 0,
    cumulativeMYRMonth:   parseFloat(row.cumulative_month) || 0,
    minutesSinceLastFuel: row.minutes_since_last != null
      ? Math.floor(parseFloat(row.minutes_since_last))
      : undefined,
  };
}

// ─── Public API ───────────────────────────────────────────────────────────────

export async function evaluateRules(
  fleetCompanyId: string,
  context: TransactionContext,
  transactionId?: string
): Promise<RuleEvaluationResult> {
  const allRules = await fetchRules(fleetCompanyId);

  // Filter to rules that apply to this driver/vehicle
  const applicable = allRules
    .filter((r) => ruleApplies(r, context))
    .sort((a, b) => scopePriority(a.scope) - scopePriority(b.scope) || a.priority - b.priority);

  for (const rule of applicable) {
    const triggered = evalCondition(rule.conditions, context);
    if (!triggered) continue;

    // Rule fired
    if (rule.action === "DENY") {
      await logEvaluation(context, rule.id, "DENY", transactionId);
      return {
        allowed: false,
        action: "DENY",
        ruleId: rule.id,
        ruleName: rule.name,
        reason: `Blocked by rule: "${rule.name}"`,
      };
    }

    if (rule.action === "REQUIRE_APPROVAL") {
      await logEvaluation(context, rule.id, "PENDING_APPROVAL", transactionId);
      return {
        allowed: "pending",
        action: "REQUIRE_APPROVAL",
        ruleId: rule.id,
        ruleName: rule.name,
        reason: `Approval required: "${rule.name}"`,
      };
    }

    if (rule.action === "WARN") {
      await logEvaluation(context, rule.id, "WARN", transactionId);
      // WARN does not stop evaluation — continue checking remaining rules
    }

    // NOTIFY: allowed, caller responsible for creating alert
  }

  await logEvaluation(context, null, "PASS", transactionId);
  return { allowed: true };
}
