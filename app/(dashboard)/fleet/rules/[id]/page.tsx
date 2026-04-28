"use client";

import { use, useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import {
  ArrowLeft, Shield, Trash2, Copy, Loader2, Clock,
  AlertTriangle, Ban, BellRing, CheckCircle2, Car, User,
  Fuel, MapPin, X, Pencil,
} from "lucide-react";
import { AppleToggle } from "@/components/shared/AppleToggle";
import { TargetSelector } from "@/components/fleet/TargetSelector";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Condition {
  field?: string;
  operator: string;
  value?: unknown;
  conditions?: Condition[];
}

interface VelocityRule {
  id: string;
  name: string;
  description: string | null;
  rule_type: string;
  preset_key: string | null;
  scope: string;
  target_driver_ids: string[] | null;
  target_vehicle_ids: string[] | null;
  conditions: Condition;
  action: string;
  priority: number;
  is_active: boolean;
  effective_from: string;
  effective_until: string | null;
  ai_prompt: string | null;
  created_at: string;
  updated_at: string;
}

interface LogEntry {
  id: string;
  evaluated_at: string;
  result: string;
  driver_name: string | null;
  vehicle_plate: string | null;
  station_name: string | null;
  context_snapshot: Record<string, unknown> | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-MY", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

const SCOPE_BADGE: Record<string, { label: string; cls: string }> = {
  fleet:               { label: "Fleet-wide",  cls: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20" },
  vehicle:             { label: "Vehicle",      cls: "bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/20" },
  driver:              { label: "Driver",       cls: "bg-green-500/15 text-green-600 dark:text-green-400 border-green-500/20" },
  driver_vehicle_pair: { label: "Driver + Vehicle", cls: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20" },
};

const ACTION_META: Record<string, { label: string; cls: string; icon: React.ElementType; desc: string }> = {
  DENY:             { label: "Deny",            icon: Ban,           cls: "text-red-600 dark:text-red-400",    desc: "Transaction is blocked immediately" },
  WARN:             { label: "Warn",            icon: AlertTriangle, cls: "text-amber-600 dark:text-amber-400", desc: "Transaction allowed but an alert is created" },
  REQUIRE_APPROVAL: { label: "Require Approval",icon: CheckCircle2,  cls: "text-orange-600 dark:text-orange-400", desc: "Transaction held until a manager approves" },
  NOTIFY:           { label: "Notify",          icon: BellRing,      cls: "text-slate-600 dark:text-slate-400", desc: "Transaction allowed; silent notification sent" },
};

const RESULT_BADGE: Record<string, string> = {
  DENY:             "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/20",
  WARN:             "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20",
  PENDING_APPROVAL: "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/20",
  PASS:             "bg-green-500/15 text-green-600 dark:text-green-400 border-green-500/20",
};

// ─── Condition renderer ───────────────────────────────────────────────────────

const FIELD_LABELS: Record<string, string> = {
  time_of_day:              "time of day",
  day_of_week:              "day of week",
  fuel_type:                "fuel type",
  txn_amount:               "transaction amount (RM)",
  txn_count_today:          "transactions today",
  txn_volume_litres:        "volume (litres)",
  station_id:               "station",
  station_brand:            "station brand",
  payment_method:           "payment method",
  cumulative_today:         "spend today (RM)",
  cumulative_month:         "spend this month (RM)",
  minutes_since_last_fuel:  "minutes since last fuel",
  odometer_delta_since_last:"km since last fueling",
  gps_distance_from_depot:  "distance from depot (km)",
  driver_assignment_status: "driver assignment",
  vehicle_id:               "vehicle ID",
  vehicle_plate:            "vehicle plate",
  driver_id:                "driver ID",
};

const OP_LABELS: Record<string, string> = {
  EQ: "is", NEQ: "is not", GT: "greater than", GTE: "at least",
  LT: "less than", LTE: "at most", IN: "is one of", NOT_IN: "is not in",
  BETWEEN: "is between", NOT_BETWEEN: "is outside",
  BEFORE: "before", AFTER: "after",
  is_assigned: "is assigned", is_not_assigned: "is not assigned",
};

function renderValue(value: unknown): string {
  if (Array.isArray(value)) return value.join(" and ");
  return String(value ?? "");
}

function renderCondition(cond: Condition, depth = 0): React.ReactNode {
  if (cond.conditions && cond.conditions.length > 0) {
    return (
      <span>
        {cond.conditions.map((c, i) => (
          <span key={i}>
            {i > 0 && (
              <span className="mx-1.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400 uppercase">
                {cond.operator}
              </span>
            )}
            {renderCondition(c, depth + 1)}
          </span>
        ))}
      </span>
    );
  }
  const field = FIELD_LABELS[cond.field ?? ""] ?? cond.field ?? "";
  const op = OP_LABELS[cond.operator] ?? cond.operator;
  const val = renderValue(cond.value);
  return (
    <span>
      <span className="font-medium text-foreground">{field}</span>
      {" "}
      <span className="text-muted-foreground">{op}</span>
      {" "}
      <span className="font-medium text-foreground">{val}</span>
    </span>
  );
}

// ─── Delete confirmation modal ────────────────────────────────────────────────

function ArchiveModal({ name, onConfirm, onCancel, loading, t }: {
  name: string; onConfirm: () => void; onCancel: () => void; loading: boolean;
  t: (key: string, values?: Record<string, string | number | Date>) => string;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-card border border-border rounded-2xl w-full max-w-sm shadow-2xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
            <Trash2 className="w-5 h-5 text-amber-500" />
          </div>
          <div>
            <h3 className="font-semibold text-foreground">{t("archiveModalTitle")}</h3>
            <p className="text-sm text-muted-foreground mt-1">
              {t("archiveModalBody", { name })}
            </p>
          </div>
        </div>
        <div className="flex gap-2 justify-end">
          <button onClick={onCancel} className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors rounded-lg hover:bg-muted">
            {t("cancelEdit")}
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 text-sm text-white rounded-lg transition-colors disabled:opacity-50"
            style={{ background: "#D97706" }}
          >
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {t("archiveConfirmBtn")}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function RuleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "FLEET_ADMIN";
  const t = useTranslations("RuleDetail");

  const [rule, setRule] = useState<VelocityRule | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [showArchive, setShowArchive] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Target edit state
  const [editingTargets, setEditingTargets] = useState(false);
  const [editDriverIds, setEditDriverIds] = useState<string[]>([]);
  const [editVehicleIds, setEditVehicleIds] = useState<string[]>([]);
  const [savingTargets, setSavingTargets] = useState(false);
  // For resolving IDs → display names in read-only view
  const [allDrivers, setAllDrivers] = useState<{ id: string; full_name: string }[]>([]);
  const [allVehicles, setAllVehicles] = useState<{ id: string; plate: string }[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/fleet/rules/${id}`);
      if (!res.ok) { setError("Rule not found"); return; }
      const data = await res.json();
      setRule(data.rule);
      setLogs(data.logs ?? []);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  // Fetch driver/vehicle lists for resolving target IDs → display names
  useEffect(() => {
    if (!rule || rule.scope === "fleet") return;
    if (rule.scope === "driver" || rule.scope === "driver_vehicle_pair") {
      fetch("/api/fleet/drivers").then(r => r.json()).then(d => setAllDrivers(d.drivers ?? []));
    }
    if (rule.scope === "vehicle" || rule.scope === "driver_vehicle_pair") {
      fetch("/api/fleet/vehicles").then(r => r.json()).then(d => setAllVehicles(d.vehicles ?? []));
    }
    // seed edit state from current rule
    setEditDriverIds(rule.target_driver_ids ?? []);
    setEditVehicleIds(rule.target_vehicle_ids ?? []);
  }, [rule?.scope, rule?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = async () => {
    if (!rule) return;
    setToggling(true);
    try {
      const res = await fetch(`/api/fleet/rules/${id}/toggle`, { method: "POST" });
      if (res.ok) {
        const { is_active } = await res.json();
        setRule((r) => r ? { ...r, is_active } : r);
      }
    } finally { setToggling(false); }
  };

  const duplicate = async () => {
    if (!rule) return;
    const res = await fetch("/api/fleet/rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: `${rule.name} (copy)`,
        description: rule.description,
        rule_type: rule.rule_type,
        preset_key: rule.preset_key,
        scope: rule.scope,
        target_driver_ids: rule.target_driver_ids,
        target_vehicle_ids: rule.target_vehicle_ids,
        conditions: rule.conditions,
        action: rule.action,
        priority: rule.priority,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      router.push(`/fleet/rules/${data.rule.id}`);
    }
  };

  const archiveRule = async () => {
    setArchiving(true);
    try {
      const res = await fetch(`/api/fleet/rules/${id}`, { method: "DELETE" });
      if (res.ok) router.push("/fleet/rules");
    } finally { setArchiving(false); }
  };

  const saveTargets = async () => {
    setSavingTargets(true);
    try {
      const res = await fetch(`/api/fleet/rules/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_driver_ids: editDriverIds.length > 0 ? editDriverIds : null,
          target_vehicle_ids: editVehicleIds.length > 0 ? editVehicleIds : null,
        }),
      });
      if (res.ok) {
        setRule(r => r ? {
          ...r,
          target_driver_ids: editDriverIds.length > 0 ? editDriverIds : null,
          target_vehicle_ids: editVehicleIds.length > 0 ? editVehicleIds : null,
        } : r);
        setEditingTargets(false);
      }
    } finally { setSavingTargets(false); }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !rule) {
    return (
      <div className="text-center py-32">
        <p className="text-muted-foreground">{error ?? t("notFound")}</p>
        <button onClick={() => router.back()} className="mt-4 text-blue-600 dark:text-blue-400 text-sm hover:underline">
          {t("goBack")}
        </button>
      </div>
    );
  }

  const scopeMeta = SCOPE_BADGE[rule.scope] ?? { label: rule.scope, cls: "bg-slate-500/15 text-slate-500 border-slate-500/20" };
  const actionMeta = ACTION_META[rule.action] ?? ACTION_META["NOTIFY"];
  const ActionIcon = actionMeta.icon;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Back + title */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            onClick={() => router.push("/fleet/rules")}
            className="p-2 text-muted-foreground hover:text-foreground transition-colors rounded-lg hover:bg-muted mt-0.5"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-semibold text-foreground">{rule.name}</h1>
              <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${scopeMeta.cls}`}>
                {scopeMeta.label}
              </span>
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${RESULT_BADGE[rule.action] ?? ""}`}>
                <ActionIcon className="w-3 h-3" />
                {actionMeta.label}
              </span>
            </div>
            {rule.description && (
              <p className="text-sm text-muted-foreground mt-1">{rule.description}</p>
            )}
          </div>
        </div>

        {/* Admin actions */}
        {isAdmin && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={duplicate}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] text-muted-foreground border border-border rounded-lg hover:bg-muted transition-colors"
            >
              <Copy className="w-3.5 h-3.5" /> {t("duplicate")}
            </button>
            <button
              onClick={() => setShowArchive(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-[12px] text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-500/30 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" /> {t("archive")}
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-4">
        {/* Left: rule details */}
        <div className="col-span-2 space-y-4">

          {/* Condition card */}
          <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
            <h2 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{t("conditionTitle")}</h2>
            <div className="bg-muted/40 rounded-xl px-4 py-3 text-sm leading-relaxed">
              <span className="text-muted-foreground font-medium">{t("condIf")} </span>
              {renderCondition(rule.conditions)}
              <span className="text-muted-foreground font-medium"> → </span>
              <span className={`font-semibold ${actionMeta.cls}`}>{actionMeta.label}</span>
            </div>
            <p className="text-[12px] text-muted-foreground">{actionMeta.desc}</p>
          </div>

          {/* Evaluation log */}
          <div className="bg-card border border-border rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border">
              <h2 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{t("recentEvaluations")}</h2>
            </div>
            {logs.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <p className="text-sm text-muted-foreground">{t("noEvaluations")}</p>
              </div>
            ) : (
              <div>
                {logs.map((log, i) => (
                  <div key={log.id} className={`flex items-center gap-4 px-5 py-3 text-sm ${i < logs.length - 1 ? "border-b border-border" : ""}`}>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border shrink-0 ${RESULT_BADGE[log.result] ?? "bg-slate-500/15 text-slate-500 border-slate-500/20"}`}>
                      {log.result}
                    </span>
                    <div className="flex items-center gap-3 text-muted-foreground text-[12px] flex-1 min-w-0">
                      {log.driver_name && (
                        <span className="flex items-center gap-1"><User className="w-3 h-3" />{log.driver_name}</span>
                      )}
                      {log.vehicle_plate && (
                        <span className="flex items-center gap-1"><Car className="w-3 h-3" />{log.vehicle_plate}</span>
                      )}
                      {log.station_name && (
                        <span className="flex items-center gap-1 truncate"><MapPin className="w-3 h-3 shrink-0" />{log.station_name}</span>
                      )}
                    </div>
                    <span className="text-[11px] text-muted-foreground/60 shrink-0">{fmtDateTime(log.evaluated_at)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: metadata */}
        <div className="space-y-4">
          {/* Status + toggle */}
          <div className="bg-card border border-border rounded-2xl p-5 space-y-4">
            <h2 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{t("statusTitle")}</h2>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-foreground">{rule.is_active ? t("statusActive") : t("statusInactive")}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {rule.is_active ? t("statusActiveDesc") : t("statusInactiveDesc")}
                </p>
              </div>
              {isAdmin && (
                toggling
                  ? <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                  : <AppleToggle on={rule.is_active} onToggle={toggle} />
              )}
            </div>
          </div>

          {/* Metadata */}
          <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
            <h2 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{t("detailsTitle")}</h2>
            {[
              { label: t("detailType"),        value: rule.rule_type },
              { label: t("detailPriority"),    value: String(rule.priority) },
              { label: t("detailActiveFrom"),  value: fmtDateTime(rule.effective_from) },
              { label: t("detailExpires"),     value: rule.effective_until ? fmtDateTime(rule.effective_until) : t("detailNever") },
              { label: t("detailCreated"),     value: fmtDateTime(rule.created_at) },
              { label: t("detailLastUpdated"), value: fmtDateTime(rule.updated_at) },
            ].map((row) => (
              <div key={row.label} className="flex items-start justify-between gap-2">
                <span className="text-[12px] text-muted-foreground shrink-0">{row.label}</span>
                <span className="text-[12px] text-foreground text-right">{row.value}</span>
              </div>
            ))}
            {rule.ai_prompt && (
              <div className="pt-2 border-t border-border">
                <p className="text-[11px] text-muted-foreground mb-1">{t("detailAiPrompt")}</p>
                <p className="text-[11px] text-foreground italic">&ldquo;{rule.ai_prompt}&rdquo;</p>
              </div>
            )}
          </div>

          {/* Assigned To */}
          {rule.scope !== "fleet" && (
            <div className="bg-card border border-border rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{t("assignedToTitle")}</h2>
                {isAdmin && !editingTargets && (
                  <button
                    onClick={() => setEditingTargets(true)}
                    className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <Pencil className="w-3 h-3" /> {t("editTargets")}
                  </button>
                )}
              </div>

              {editingTargets ? (
                <div className="space-y-3">
                  <TargetSelector
                    scope={rule.scope}
                    driverIds={editDriverIds}
                    vehicleIds={editVehicleIds}
                    onDriverChange={setEditDriverIds}
                    onVehicleChange={setEditVehicleIds}
                  />
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={saveTargets}
                      disabled={savingTargets}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-[12px] rounded-lg transition-colors disabled:opacity-40"
                    >
                      {savingTargets && <Loader2 className="w-3 h-3 animate-spin" />}
                      {t("saveTargets")}
                    </button>
                    <button
                      onClick={() => {
                        setEditingTargets(false);
                        setEditDriverIds(rule.target_driver_ids ?? []);
                        setEditVehicleIds(rule.target_vehicle_ids ?? []);
                      }}
                      className="px-3 py-1.5 text-[12px] text-muted-foreground hover:text-foreground transition-colors rounded-lg hover:bg-muted"
                    >
                      {t("cancelEdit")}
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  {/* Driver targets */}
                  {(rule.scope === "driver" || rule.scope === "driver_vehicle_pair") && (
                    <div className="space-y-1.5 mb-2">
                      <p className="text-[11px] text-muted-foreground">
                        {rule.scope === "driver_vehicle_pair" ? t("labelDriver") : t("labelDrivers")}
                      </p>
                      {(rule.target_driver_ids ?? []).length === 0 ? (
                        <p className="text-[12px] text-foreground/50 italic">{t("allActiveDrivers")}</p>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {(rule.target_driver_ids ?? []).map(did => {
                            const d = allDrivers.find(x => x.id === did);
                            return (
                              <span key={did} className="inline-flex items-center px-2 py-0.5 bg-green-500/10 border border-green-500/20 text-green-600 dark:text-green-400 rounded-md text-[11px]">
                                <User className="w-2.5 h-2.5 mr-1" />
                                {d?.full_name ?? did}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                  {/* Vehicle targets */}
                  {(rule.scope === "vehicle" || rule.scope === "driver_vehicle_pair") && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] text-muted-foreground">
                        {rule.scope === "driver_vehicle_pair" ? t("labelVehicle") : t("labelVehicles")}
                      </p>
                      {(rule.target_vehicle_ids ?? []).length === 0 ? (
                        <p className="text-[12px] text-foreground/50 italic">{t("allVehicles")}</p>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {(rule.target_vehicle_ids ?? []).map(vid => {
                            const v = allVehicles.find(x => x.id === vid);
                            return (
                              <span key={vid} className="inline-flex items-center px-2 py-0.5 bg-purple-500/10 border border-purple-500/20 text-purple-600 dark:text-purple-400 rounded-md text-[11px]">
                                <Car className="w-2.5 h-2.5 mr-1" />
                                {v?.plate ?? vid}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {showArchive && (
        <ArchiveModal
          name={rule.name}
          onConfirm={archiveRule}
          onCancel={() => setShowArchive(false)}
          loading={archiving}
          t={t}
        />
      )}
    </div>
  );
}
