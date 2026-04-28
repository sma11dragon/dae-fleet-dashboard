"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  Shield, Plus, Loader2, RefreshCw, ChevronRight, Bot, X,
  Clock, Hash, Fuel, DollarSign, AlertTriangle, BellRing,
  CheckCircle2, Ban, Archive, RotateCcw, ChevronDown, PowerOff,
} from "lucide-react";
import { AppleToggle } from "@/components/shared/AppleToggle";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { TargetSelector } from "@/components/fleet/TargetSelector";

// ─── Types ────────────────────────────────────────────────────────────────────

interface VelocityRule {
  id: string;
  name: string;
  description: string | null;
  rule_type: string;
  preset_key: string | null;
  scope: "fleet" | "vehicle" | "driver" | "driver_vehicle_pair";
  conditions: ConditionGroup;
  action: "DENY" | "WARN" | "REQUIRE_APPROVAL" | "NOTIFY";
  priority: number;
  is_active: boolean;
  effective_from: string;
  effective_until: string | null;
  last_triggered_at: string | null;
  trigger_count: string;
}

interface ConditionGroup {
  operator: "AND" | "OR";
  conditions: (ConditionLeaf | ConditionGroup)[];
}

interface ConditionLeaf {
  field: string;
  operator: string;
  value: unknown;
}

// ─── Badge helpers ────────────────────────────────────────────────────────────


const SCOPE_BADGE: Record<string, { labelKey: string; cls: string }> = {
  fleet:               { labelKey: "scopeFleet",   cls: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/20" },
  vehicle:             { labelKey: "scopeVehicle", cls: "bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/20" },
  driver:              { labelKey: "scopeDriver",  cls: "bg-green-500/15 text-green-600 dark:text-green-400 border-green-500/20" },
  driver_vehicle_pair: { labelKey: "scopePair",    cls: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20" },
};

const ACTION_BADGE: Record<string, { labelKey: string; cls: string; icon: React.ElementType }> = {
  DENY:             { labelKey: "actionDeny",     cls: "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/20",             icon: Ban },
  WARN:             { labelKey: "actionWarn",     cls: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/20",     icon: AlertTriangle },
  REQUIRE_APPROVAL: { labelKey: "actionApproval", cls: "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/20", icon: CheckCircle2 },
  NOTIFY:           { labelKey: "actionNotify",   cls: "bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/20",    icon: BellRing },
};

function ScopeBadge({ scope }: { scope: string }) {
  const t = useTranslations("rules");
  const m = SCOPE_BADGE[scope] ?? { labelKey: null, cls: "bg-slate-500/15 text-slate-400 border-slate-500/20" };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${m.cls}`}>
      {m.labelKey ? t(m.labelKey as Parameters<typeof t>[0]) : scope}
    </span>
  );
}

function ActionBadge({ action }: { action: string }) {
  const t = useTranslations("rules");
  const m = ACTION_BADGE[action] ?? { labelKey: null, cls: "bg-slate-500/15 text-slate-400 border-slate-500/20", icon: BellRing };
  const Icon = m.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${m.cls}`}>
      <Icon className="w-3 h-3" />
      {m.labelKey ? t(m.labelKey as Parameters<typeof t>[0]) : action}
    </span>
  );
}

function timeAgo(iso: string | null, t: ReturnType<typeof useTranslations>) {
  if (!iso) return t("timeAgoNever");
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return t("timeAgoJustNow");
  if (mins < 60) return t("timeAgoMins", { mins });
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return t("timeAgoHrs", { hrs });
  return t("timeAgoDays", { days: Math.floor(hrs / 24) });
}

// ─── Condition plain-English renderer ────────────────────────────────────────

type TRules = ReturnType<typeof useTranslations<"rules">>;

function renderConditionGroup(group: ConditionGroup, t: TRules, depth = 0): string {
  const parts = group.conditions.map((c) => {
    if ("field" in c) return renderLeaf(c as ConditionLeaf, t);
    return `(${renderConditionGroup(c as ConditionGroup, t, depth + 1)})`;
  });
  return parts.join(` ${group.operator} `);
}

function renderLeaf(c: ConditionLeaf, t: TRules): string {
  const fieldLabel: Record<string, string> = {
    time_of_day:               t("condFieldTimeOfDay"),
    day_of_week:               t("condFieldDayOfWeek"),
    fuel_type:                 t("condFieldFuelType"),
    txn_amount:                t("condFieldTxnAmount"),
    txn_count_today:           t("condFieldTxnCountToday"),
    txn_volume_litres:         t("condFieldTxnVolumeLitres"),
    station_brand:             t("condFieldStationBrand"),
    station_id:                t("condFieldStationId"),
    payment_method:            t("condFieldPaymentMethod"),
    cumulative_today:          t("condFieldCumulativeToday"),
    cumulative_month:          t("condFieldCumulativeMonth"),
    minutes_since_last_fuel:   t("condFieldMinsSinceLastFuel"),
    odometer_delta_since_last: t("condFieldOdometerDelta"),
    gps_distance_from_depot:   t("condFieldGpsDistance"),
    driver_assignment_status:  t("condFieldDriverAssignment"),
    vehicle_id:                t("condFieldVehicleId"),
    vehicle_plate:             t("condFieldVehiclePlate"),
    driver_id:                 t("condFieldDriverId"),
  };
  const opLabel: Record<string, string> = {
    EQ: t("opIs"), NEQ: t("opIsNot"), GT: t("opGreaterThan"), GTE: t("opGte"),
    LT: t("opLessThan"), LTE: t("opLte"),
    IN: t("opIsOneOf"), NOT_IN: t("opIsNotIn"),
    BETWEEN: t("opBetween"), NOT_BETWEEN: t("opOutside"),
    BEFORE: t("opBefore"), AFTER: t("opAfter"),
    is_assigned: t("opIsAssigned"), is_not_assigned: t("opIsNotAssigned"),
  };
  const f = fieldLabel[c.field] ?? c.field;
  const op = opLabel[c.operator] ?? c.operator;
  const v = Array.isArray(c.value) ? c.value.join(", ") : String(c.value);
  return `${f} ${op} ${v}`;
}

// ─── New Rule Modal ───────────────────────────────────────────────────────────

type Tab = "template" | "builder" | "askdae";

const PRESET_TEMPLATES = [
  { key: "time_window",         labelKey: "tplTimeWindow",         icon: Clock,       descKey: "tplTimeWindowDesc" },
  { key: "daily_txn_count",     labelKey: "tplDailyTxnCount",      icon: Hash,        descKey: "tplDailyTxnCountDesc" },
  { key: "per_txn_cap",         labelKey: "tplPerTxnCap",          icon: DollarSign,  descKey: "tplPerTxnCapDesc" },
  { key: "fuel_type_whitelist",  labelKey: "tplFuelTypeWhitelist",  icon: Fuel,        descKey: "tplFuelTypeWhitelistDesc" },
];

interface TemplateFormState {
  preset_key: string;
  name: string;
  action: string;
  scope: string;
  target_driver_ids: string[];
  target_vehicle_ids: string[];
  // time_window
  tw_start: string;
  tw_end: string;
  // daily_txn_count
  dtc_max: string;
  // per_txn_cap
  ptc_amount: string;
  // fuel_type_whitelist
  ftw_types: string[];
}

function buildConditionsFromTemplate(s: TemplateFormState): ConditionGroup | null {
  if (s.preset_key === "time_window") {
    return { operator: "AND", conditions: [{ field: "time_of_day", operator: "BETWEEN", value: [s.tw_start, s.tw_end] }] };
  }
  if (s.preset_key === "daily_txn_count") {
    return { operator: "AND", conditions: [{ field: "txn_count_today", operator: "GTE", value: parseInt(s.dtc_max) || 1 }] };
  }
  if (s.preset_key === "per_txn_cap") {
    return { operator: "AND", conditions: [{ field: "txn_amount", operator: "GT", value: parseFloat(s.ptc_amount) || 0 }] };
  }
  if (s.preset_key === "fuel_type_whitelist") {
    return { operator: "AND", conditions: [{ field: "fuel_type", operator: "NOT_IN", value: s.ftw_types }] };
  }
  return null;
}

const FUEL_TYPES = ["Diesel", "RON95", "RON97", "E5", "E10"];

function TemplateForm({ form, onChange }: { form: TemplateFormState; onChange: (f: TemplateFormState) => void }) {
  const t = useTranslations("rules");
  const set = (patch: Partial<TemplateFormState>) => onChange({ ...form, ...patch });

  return (
    <div className="space-y-4">
      {/* Preset picker */}
      <div>
        <label className="block text-[11px] text-white/40 uppercase tracking-wider mb-2">{t("labelTemplate")}</label>
        <div className="grid grid-cols-2 gap-2">
          {PRESET_TEMPLATES.map((tpl) => {
            const Icon = tpl.icon;
            return (
              <button
                key={tpl.key}
                onClick={() => set({ preset_key: tpl.key, name: t(tpl.labelKey as Parameters<typeof t>[0]) })}
                className={`flex items-start gap-2 p-3 rounded-xl border text-left transition-all ${
                  form.preset_key === tpl.key
                    ? "border-[var(--dae-blue-500)] bg-[rgba(76,132,255,0.12)]"
                    : "border-white/10 bg-white/[0.03] hover:border-white/20"
                }`}
              >
                <Icon className="w-4 h-4 mt-0.5 text-white/50 shrink-0" />
                <div>
                  <p className="text-[12px] font-medium text-white/80">{t(tpl.labelKey as Parameters<typeof t>[0])}</p>
                  <p className="text-[10px] text-white/35 mt-0.5">{t(tpl.descKey as Parameters<typeof t>[0])}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Name */}
      <div>
        <label className="block text-[11px] text-white/40 uppercase tracking-wider mb-1.5">{t("labelRuleName")}</label>
        <input
          value={form.name}
          onChange={(e) => set({ name: e.target.value })}
          placeholder={t("placeholderRuleName")}
          className="w-full bg-white/[0.05] border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[var(--dae-blue-500)]"
        />
      </div>

      {/* Scope + Action row */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] text-white/40 uppercase tracking-wider mb-1.5">{t("labelScope")}</label>
          <select
            value={form.scope}
            onChange={(e) => set({ scope: e.target.value })}
            className="w-full bg-[#1A1B2E] border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--dae-blue-500)]"
          >
            <option value="fleet">{t("scopeFleetWide")}</option>
            <option value="driver">{t("scopeDriver")}</option>
            <option value="vehicle">{t("scopeVehicle")}</option>
            <option value="driver_vehicle_pair">{t("scopeDriverVehiclePair")}</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-white/40 uppercase tracking-wider mb-1.5">{t("labelAction")}</label>
          <select
            value={form.action}
            onChange={(e) => set({ action: e.target.value })}
            className="w-full bg-[#1A1B2E] border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--dae-blue-500)]"
          >
            <option value="DENY">{t("actionDenyFull")}</option>
            <option value="WARN">{t("actionWarnFull")}</option>
            <option value="REQUIRE_APPROVAL">{t("actionRequireApproval")}</option>
            <option value="NOTIFY">{t("actionNotifyFull")}</option>
          </select>
        </div>
      </div>

      {/* Target selector — shown when scope ≠ fleet */}
      <TargetSelector
        scope={form.scope}
        driverIds={form.target_driver_ids}
        vehicleIds={form.target_vehicle_ids}
        onDriverChange={ids => set({ target_driver_ids: ids })}
        onVehicleChange={ids => set({ target_vehicle_ids: ids })}
      />

      {/* Template-specific fields */}
      {form.preset_key === "time_window" && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] text-white/40 uppercase tracking-wider mb-1.5">{t("labelStartTime")}</label>
            <input type="time" value={form.tw_start} onChange={(e) => set({ tw_start: e.target.value })}
              className="w-full bg-white/[0.05] border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--dae-blue-500)] [color-scheme:dark]" />
          </div>
          <div>
            <label className="block text-[11px] text-white/40 uppercase tracking-wider mb-1.5">{t("labelEndTime")}</label>
            <input type="time" value={form.tw_end} onChange={(e) => set({ tw_end: e.target.value })}
              className="w-full bg-white/[0.05] border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--dae-blue-500)] [color-scheme:dark]" />
          </div>
        </div>
      )}

      {form.preset_key === "daily_txn_count" && (
        <div>
          <label className="block text-[11px] text-white/40 uppercase tracking-wider mb-1.5">{t("labelMaxTxnDay")}</label>
          <input type="number" min="1" value={form.dtc_max} onChange={(e) => set({ dtc_max: e.target.value })}
            placeholder="e.g. 3"
            className="w-full bg-white/[0.05] border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[var(--dae-blue-500)]" />
        </div>
      )}

      {form.preset_key === "per_txn_cap" && (
        <div>
          <label className="block text-[11px] text-white/40 uppercase tracking-wider mb-1.5">{t("labelMaxAmountRm")}</label>
          <input type="number" min="0" value={form.ptc_amount} onChange={(e) => set({ ptc_amount: e.target.value })}
            placeholder="e.g. 200"
            className="w-full bg-white/[0.05] border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[var(--dae-blue-500)]" />
        </div>
      )}

      {form.preset_key === "fuel_type_whitelist" && (
        <div>
          <label className="block text-[11px] text-white/40 uppercase tracking-wider mb-2">{t("labelAllowedFuelTypes")}</label>
          <div className="flex flex-wrap gap-2">
            {FUEL_TYPES.map((ft) => {
              const selected = form.ftw_types.includes(ft);
              return (
                <button
                  key={ft}
                  onClick={() => set({ ftw_types: selected ? form.ftw_types.filter((x) => x !== ft) : [...form.ftw_types, ft] })}
                  className={`px-3 py-1 rounded-lg text-[12px] border transition-all ${
                    selected
                      ? "bg-[rgba(76,132,255,0.15)] border-[var(--dae-blue-500)] text-[var(--dae-blue-400)]"
                      : "bg-white/[0.04] border-white/10 text-white/50 hover:border-white/20"
                  }`}
                >
                  {ft}
                </button>
              );
            })}
          </div>
          <p className="text-[10px] text-white/35 mt-1.5">{t("hintFuelTypeWhitelist")}</p>
        </div>
      )}
    </div>
  );
}

// ─── Builder tab ──────────────────────────────────────────────────────────────

const BUILDER_FIELDS = [
  { value: "fuel_type",                 labelKey: "fieldFuelType",          ops: ["EQ","NEQ","IN","NOT_IN"],           input: "fuel_multiselect" },
  { value: "time_of_day",              labelKey: "fieldTimeOfDay",          ops: ["BEFORE","AFTER","BETWEEN","NOT_BETWEEN"], input: "time" },
  { value: "txn_amount",               labelKey: "fieldTxnAmount",          ops: ["GT","GTE","LT","LTE","BETWEEN"],    input: "number" },
  { value: "txn_count_today",          labelKey: "fieldTxnCountToday",      ops: ["GTE","GT","LT","LTE","EQ"],         input: "number" },
  { value: "station_brand",            labelKey: "fieldStationBrand",       ops: ["EQ","NEQ","IN","NOT_IN"],           input: "text" },
  { value: "payment_method",           labelKey: "fieldPaymentMethod",      ops: ["EQ","NEQ","IN","NOT_IN"],           input: "text" },
  { value: "cumulative_today",         labelKey: "fieldCumulativeToday",    ops: ["GT","GTE","LT","LTE"],              input: "number" },
  { value: "cumulative_month",         labelKey: "fieldCumulativeMonth",    ops: ["GT","GTE","LT","LTE"],              input: "number" },
  { value: "minutes_since_last_fuel",  labelKey: "fieldMinsSinceLastFuel",  ops: ["GT","GTE","LT"],                    input: "number" },
  { value: "odometer_delta_since_last", labelKey: "fieldKmSinceLastFuel",   ops: ["GT","GTE","LT"],                    input: "number" },
];

const OP_LABEL_KEYS: Record<string, string> = {
  EQ:"opIs", NEQ:"opIsNot", GT:"opGreaterThan", GTE:"opGte", LT:"opLessThan", LTE:"opLte",
  IN:"opIn", NOT_IN:"opNotIn", BETWEEN:"opBetween", NOT_BETWEEN:"opNotBetween",
  BEFORE:"opBefore", AFTER:"opAfter",
};

interface BuilderCondition { field: string; operator: string; value: string; value2: string; }

function BuilderTab({
  conditions, groupOp, onChange, onGroupOpChange,
}: {
  conditions: BuilderCondition[];
  groupOp: "AND" | "OR";
  onChange: (c: BuilderCondition[]) => void;
  onGroupOpChange: (op: "AND" | "OR") => void;
}) {
  const t = useTranslations("rules");
  const add = () => onChange([...conditions, { field: "txn_amount", operator: "GT", value: "", value2: "" }]);
  const remove = (i: number) => onChange(conditions.filter((_, idx) => idx !== i));
  const update = (i: number, patch: Partial<BuilderCondition>) => {
    const next = [...conditions];
    next[i] = { ...next[i], ...patch };
    onChange(next);
  };

  return (
    <div className="space-y-3">
      {conditions.map((cond, i) => {
        const fieldDef = BUILDER_FIELDS.find((f) => f.value === cond.field) ?? BUILDER_FIELDS[0];
        const isBetween = cond.operator === "BETWEEN" || cond.operator === "NOT_BETWEEN";
        return (
          <div key={i}>
            {i > 0 && (
              <div className="flex items-center gap-2 my-2">
                <div className="flex-1 h-px bg-white/8" />
                <button
                  onClick={() => onGroupOpChange(groupOp === "AND" ? "OR" : "AND")}
                  className="px-3 py-0.5 rounded-full text-[11px] border border-white/15 text-white/40 hover:text-white/70 hover:border-white/25 transition-all"
                >
                  {groupOp}
                </button>
                <div className="flex-1 h-px bg-white/8" />
              </div>
            )}
            <div className="flex items-center gap-2 bg-white/[0.03] border border-white/8 rounded-xl p-3">
              <span className="text-[11px] text-white/30 font-medium w-4">{t("condPrefix")}</span>
              <select
                value={cond.field}
                onChange={(e) => update(i, { field: e.target.value, operator: BUILDER_FIELDS.find(f => f.value === e.target.value)?.ops[0] ?? "EQ", value: "", value2: "" })}
                className="bg-[#1A1B2E] border border-white/10 rounded-lg px-2 py-1.5 text-[12px] text-white focus:outline-none focus:border-[var(--dae-blue-500)] flex-1"
              >
                {BUILDER_FIELDS.map((f) => <option key={f.value} value={f.value}>{t(f.labelKey as Parameters<typeof t>[0])}</option>)}
              </select>
              <select
                value={cond.operator}
                onChange={(e) => update(i, { operator: e.target.value })}
                className="bg-[#1A1B2E] border border-white/10 rounded-lg px-2 py-1.5 text-[12px] text-white focus:outline-none focus:border-[var(--dae-blue-500)]"
              >
                {fieldDef.ops.map((op) => <option key={op} value={op}>{t((OP_LABEL_KEYS[op] ?? "opIs") as Parameters<typeof t>[0])}</option>)}
              </select>
              {fieldDef.input === "fuel_multiselect" ? (
                <input
                  value={cond.value}
                  onChange={(e) => update(i, { value: e.target.value })}
                  placeholder="Diesel, RON95..."
                  className="bg-white/[0.05] border border-white/10 rounded-lg px-2 py-1.5 text-[12px] text-white placeholder:text-white/25 focus:outline-none focus:border-[var(--dae-blue-500)] w-28"
                />
              ) : fieldDef.input === "time" ? (
                <>
                  <input type="time" value={cond.value} onChange={(e) => update(i, { value: e.target.value })}
                    className="bg-white/[0.05] border border-white/10 rounded-lg px-2 py-1.5 text-[12px] text-white focus:outline-none focus:border-[var(--dae-blue-500)] [color-scheme:dark] w-24" />
                  {isBetween && (
                    <><span className="text-[11px] text-white/30">–</span>
                    <input type="time" value={cond.value2} onChange={(e) => update(i, { value2: e.target.value })}
                      className="bg-white/[0.05] border border-white/10 rounded-lg px-2 py-1.5 text-[12px] text-white focus:outline-none focus:border-[var(--dae-blue-500)] [color-scheme:dark] w-24" /></>
                  )}
                </>
              ) : (
                <>
                  <input type="number" value={cond.value} onChange={(e) => update(i, { value: e.target.value })}
                    className="bg-white/[0.05] border border-white/10 rounded-lg px-2 py-1.5 text-[12px] text-white focus:outline-none focus:border-[var(--dae-blue-500)] w-20" />
                  {isBetween && (
                    <><span className="text-[11px] text-white/30">–</span>
                    <input type="number" value={cond.value2} onChange={(e) => update(i, { value2: e.target.value })}
                      className="bg-white/[0.05] border border-white/10 rounded-lg px-2 py-1.5 text-[12px] text-white focus:outline-none focus:border-[var(--dae-blue-500)] w-20" /></>
                  )}
                </>
              )}
              <button onClick={() => remove(i)} className="text-white/20 hover:text-red-400 transition-colors ml-1">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}
      <button
        onClick={add}
        className="flex items-center gap-2 text-[12px] text-white/40 hover:text-white/70 transition-colors px-1 py-1"
      >
        <Plus className="w-3.5 h-3.5" /> {t("addCondition")}
      </button>
    </div>
  );
}

function buildConditionsFromBuilder(conditions: BuilderCondition[], groupOp: "AND" | "OR"): ConditionGroup {
  return {
    operator: groupOp,
    conditions: conditions.map((c) => {
      const isList = c.operator === "IN" || c.operator === "NOT_IN";
      const isBetween = c.operator === "BETWEEN" || c.operator === "NOT_BETWEEN";
      const fieldDef = BUILDER_FIELDS.find((f) => f.value === c.field);
      let value: unknown;
      if (isList) {
        value = c.value.split(",").map((s) => s.trim()).filter(Boolean);
      } else if (isBetween) {
        value = fieldDef?.input === "number" ? [parseFloat(c.value), parseFloat(c.value2)] : [c.value, c.value2];
      } else {
        value = fieldDef?.input === "number" ? parseFloat(c.value) : c.value;
      }
      return { field: c.field, operator: c.operator, value };
    }),
  };
}

// ─── AskDAE tab ───────────────────────────────────────────────────────────────

interface AiRule {
  name: string;
  scope: string;
  action: string;
  conditions: ConditionGroup;
  description: string;
}

function AskDAETab({ onSave }: { onSave: (rule: AiRule) => Promise<void> }) {
  const t = useTranslations("rules");
  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ rules: AiRule[]; explanation: string } | null>(null);
  const [savingIdx, setSavingIdx] = useState<number | null>(null);

  const generate = async () => {
    if (!prompt.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/fleet/rules/ai-generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json();
      setResult(data);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-[11px] text-white/40 uppercase tracking-wider mb-1.5">{t("labelDescribeRule")}</label>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          rows={3}
          placeholder={t("placeholderAskDae")}
          className="w-full bg-white/[0.05] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[var(--dae-blue-500)] resize-none"
        />
      </div>
      <button
        onClick={generate}
        disabled={loading || !prompt.trim()}
        className="flex items-center gap-2 px-4 py-2 bg-[var(--dae-blue-600)] hover:bg-[var(--dae-blue-500)] text-white text-sm rounded-lg transition-colors disabled:opacity-40"
      >
        {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bot className="w-3.5 h-3.5" />}
        {t("generateRules")}
      </button>

      {result && (
        <div className="space-y-3 pt-2">
          {result.explanation && (
            <div className="bg-[rgba(76,132,255,0.08)] border border-[rgba(76,132,255,0.15)] rounded-xl p-3">
              <p className="text-[12px] text-white/60">{result.explanation}</p>
            </div>
          )}
          {result.rules.map((r, i) => (
            <div key={i} className="bg-white/[0.03] border border-white/10 rounded-xl p-4 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-white">{r.name}</p>
                  <p className="text-[11px] text-white/40 mt-0.5">{r.description}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <ScopeBadge scope={r.scope} />
                  <ActionBadge action={r.action} />
                </div>
              </div>
              <p className="text-[11px] text-white/50 bg-white/[0.04] rounded-lg px-3 py-2 font-mono">
                {t("condPrefix")} {renderConditionGroup(r.conditions, t)}
              </p>
              <button
                onClick={async () => { setSavingIdx(i); await onSave(r); setSavingIdx(null); }}
                disabled={savingIdx === i}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-green-500/15 border border-green-500/25 text-green-400 text-[12px] rounded-lg hover:bg-green-500/25 transition-colors disabled:opacity-40"
              >
                {savingIdx === i ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                {t("saveRule")}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── New Rule Modal ───────────────────────────────────────────────────────────

function NewRuleModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const t = useTranslations("rules");
  const tCommon = useTranslations("common");
  const [tab, setTab] = useState<Tab>("template");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [templateForm, setTemplateForm] = useState<TemplateFormState>({
    preset_key: "time_window", name: "Fueling Hours", action: "DENY", scope: "fleet",
    target_driver_ids: [], target_vehicle_ids: [],
    tw_start: "23:00", tw_end: "05:00", dtc_max: "3", ptc_amount: "200",
    ftw_types: ["Diesel"],
  });

  const [builderName, setBuilderName] = useState("");
  const [builderAction, setBuilderAction] = useState("DENY");
  const [builderScope, setBuilderScope] = useState("fleet");
  const [builderConditions, setBuilderConditions] = useState<BuilderCondition[]>([
    { field: "txn_amount", operator: "GT", value: "200", value2: "" },
  ]);
  const [builderGroupOp, setBuilderGroupOp] = useState<"AND" | "OR">("AND");
  const [builderTargetDriverIds, setBuilderTargetDriverIds] = useState<string[]>([]);
  const [builderTargetVehicleIds, setBuilderTargetVehicleIds] = useState<string[]>([]);

  const saveTemplate = async () => {
    const conditions = buildConditionsFromTemplate(templateForm);
    if (!conditions) { setError("Please select a template and fill in all fields."); return; }
    setSaving(true); setError(null);
    try {
      const res = await fetch("/api/fleet/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: templateForm.name, rule_type: "preset",
          preset_key: templateForm.preset_key, scope: templateForm.scope,
          action: templateForm.action, conditions,
          target_driver_ids: templateForm.target_driver_ids.length > 0 ? templateForm.target_driver_ids : null,
          target_vehicle_ids: templateForm.target_vehicle_ids.length > 0 ? templateForm.target_vehicle_ids : null,
        }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error ?? "Failed"); }
      onSaved();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally { setSaving(false); }
  };

  const saveBuilder = async () => {
    if (!builderName.trim()) { setError("Rule name is required."); return; }
    const conditions = buildConditionsFromBuilder(builderConditions, builderGroupOp);
    setSaving(true); setError(null);
    try {
      const res = await fetch("/api/fleet/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: builderName, rule_type: "custom", scope: builderScope, action: builderAction, conditions,
          target_driver_ids: builderTargetDriverIds.length > 0 ? builderTargetDriverIds : null,
          target_vehicle_ids: builderTargetVehicleIds.length > 0 ? builderTargetVehicleIds : null,
        }),
      });
      if (!res.ok) { const d = await res.json(); throw new Error(d.error ?? "Failed"); }
      onSaved();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally { setSaving(false); }
  };

  const saveAiRule = async (rule: AiRule) => {
    const res = await fetch("/api/fleet/rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...rule, rule_type: "ai_generated" }),
    });
    if (res.ok) onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-[#0F1629] border border-white/10 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/8">
          <h2 className="text-base font-semibold text-white">{t("modalTitle")}</h2>
          <button onClick={onClose} className="text-white/30 hover:text-white/70 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-white/8 px-6">
          {(["template", "builder", "askdae"] as Tab[]).map((tabKey) => (
            <button
              key={tabKey}
              onClick={() => setTab(tabKey)}
              className={`px-4 py-2.5 text-[13px] font-medium border-b-2 transition-all -mb-px ${
                tab === tabKey
                  ? "border-[var(--dae-blue-500)] text-white"
                  : "border-transparent text-white/35 hover:text-white/60"
              }`}
            >
              {tabKey === "template" ? t("tabTemplate") : tabKey === "builder" ? t("tabBuilder") : t("tabAskDAE")}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {tab === "template" && <TemplateForm form={templateForm} onChange={setTemplateForm} />}

          {tab === "builder" && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-1">
                  <label className="block text-[11px] text-white/40 uppercase tracking-wider mb-1.5">{t("labelRuleName")}</label>
                  <input value={builderName} onChange={(e) => setBuilderName(e.target.value)} placeholder={t("placeholderRuleNameShort")}
                    className="w-full bg-white/[0.05] border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[var(--dae-blue-500)]" />
                </div>
                <div>
                  <label className="block text-[11px] text-white/40 uppercase tracking-wider mb-1.5">{t("labelScope")}</label>
                  <select value={builderScope} onChange={(e) => setBuilderScope(e.target.value)}
                    className="w-full bg-[#1A1B2E] border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--dae-blue-500)]">
                    <option value="fleet">{t("scopeFleetWide")}</option>
                    <option value="driver">{t("scopeDriver")}</option>
                    <option value="vehicle">{t("scopeVehicle")}</option>
                    <option value="driver_vehicle_pair">{t("scopePair")}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-white/40 uppercase tracking-wider mb-1.5">{t("labelAction")}</label>
                  <select value={builderAction} onChange={(e) => setBuilderAction(e.target.value)}
                    className="w-full bg-[#1A1B2E] border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--dae-blue-500)]">
                    <option value="DENY">{t("actionDenyFull")}</option>
                    <option value="WARN">{t("actionWarnFull")}</option>
                    <option value="REQUIRE_APPROVAL">{t("actionRequireApproval")}</option>
                    <option value="NOTIFY">{t("actionNotifyFull")}</option>
                  </select>
                </div>
              </div>
              <TargetSelector
                scope={builderScope}
                driverIds={builderTargetDriverIds}
                vehicleIds={builderTargetVehicleIds}
                onDriverChange={setBuilderTargetDriverIds}
                onVehicleChange={setBuilderTargetVehicleIds}
              />
              <div>
                <label className="block text-[11px] text-white/40 uppercase tracking-wider mb-2">{t("labelConditions")}</label>
                <BuilderTab
                  conditions={builderConditions}
                  groupOp={builderGroupOp}
                  onChange={setBuilderConditions}
                  onGroupOpChange={setBuilderGroupOp}
                />
              </div>
            </div>
          )}

          {tab === "askdae" && <AskDAETab onSave={saveAiRule} />}
        </div>

        {/* Footer */}
        {tab !== "askdae" && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-white/8">
            {error ? <p className="text-[12px] text-red-400">{error}</p> : <span />}
            <div className="flex gap-2">
              <button onClick={onClose} className="px-4 py-2 text-sm text-white/40 hover:text-white/70 transition-colors">
                {tCommon("cancel")}
              </button>
              <button
                onClick={tab === "template" ? saveTemplate : saveBuilder}
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 bg-[var(--dae-blue-600)] hover:bg-[var(--dae-blue-500)] text-white text-sm rounded-lg transition-colors disabled:opacity-40"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t("saveRule")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function RulesPage() {
  const t = useTranslations("rules");
  const { data: session } = useSession();
  const [rules, setRules] = useState<VelocityRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [archivedRules, setArchivedRules] = useState<VelocityRule[]>([]);
  const [showArchive, setShowArchive] = useState(false);
  const [loadingArchive, setLoadingArchive] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const isAdmin = session?.user?.role === "FLEET_ADMIN";

  const loadRules = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/fleet/rules");
      if (res.ok) {
        const data = await res.json();
        setRules(data.rules ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadArchivedRules = useCallback(async () => {
    setLoadingArchive(true);
    try {
      const res = await fetch("/api/fleet/rules?archived=true");
      if (res.ok) {
        const data = await res.json();
        setArchivedRules(data.rules ?? []);
      }
    } finally {
      setLoadingArchive(false);
    }
  }, []);

  const toggleArchiveSection = () => {
    if (!showArchive && archivedRules.length === 0) loadArchivedRules();
    setShowArchive((v) => !v);
  };

  const restoreRule = async (id: string) => {
    setRestoringId(id);
    try {
      const res = await fetch(`/api/fleet/rules/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_archived: false, is_active: false }),
      });
      if (res.ok) {
        setArchivedRules((prev) => prev.filter((r) => r.id !== id));
        loadRules();
      }
    } finally {
      setRestoringId(null);
    }
  };

  useEffect(() => { loadRules(); }, [loadRules]);

  const toggleRule = async (id: string) => {
    setTogglingId(id);
    try {
      const res = await fetch(`/api/fleet/rules/${id}/toggle`, { method: "POST" });
      if (res.ok) {
        const { is_active } = await res.json();
        setRules((prev) => prev.map((r) => r.id === id ? { ...r, is_active } : r));
      }
    } finally {
      setTogglingId(null);
    }
  };

  const active = rules.filter((r) => r.is_active);
  const inactive = rules.filter((r) => !r.is_active);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
            <Shield className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-foreground tracking-tight">{t("pageTitle")}</h1>
            <p className="text-[12px] text-muted-foreground">{t("pageSubtitle")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={loadRules} className="p-2 text-muted-foreground hover:text-foreground transition-colors rounded-lg hover:bg-muted">
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          {isAdmin && (
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 px-4 py-2 text-sm rounded-xl transition-colors font-medium shadow-sm"
              style={{ background: "#2563EB", color: "#ffffff" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "#1D4ED8")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "#2563EB")}
            >
              <Plus className="w-4 h-4" />
              {t("newRule")}
            </button>
          )}
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-3">
        {[
          {
            labelKey: "statActiveRules",
            value: active.length,
            valueColor: "text-green-600 dark:text-green-400",
            iconBg: "bg-green-500/10",
            iconColor: "text-green-600 dark:text-green-400",
            Icon: CheckCircle2,
            tipKey: "statActiveRulesTooltip",
          },
          {
            labelKey: "statDenyRules",
            value: rules.filter(r => r.action === "DENY").length,
            valueColor: "text-red-600 dark:text-red-400",
            iconBg: "bg-red-500/10",
            iconColor: "text-red-600 dark:text-red-400",
            Icon: Ban,
            tipKey: "statDenyRulesTooltip",
          },
          {
            labelKey: "statWarnRules",
            value: rules.filter(r => r.action === "WARN").length,
            valueColor: "text-amber-600 dark:text-amber-400",
            iconBg: "bg-amber-500/10",
            iconColor: "text-amber-600 dark:text-amber-400",
            Icon: AlertTriangle,
            tipKey: "statWarnRulesTooltip",
          },
          {
            labelKey: "statInactiveRules",
            value: inactive.length,
            valueColor: "text-muted-foreground",
            iconBg: "bg-slate-500/10",
            iconColor: "text-muted-foreground",
            Icon: PowerOff,
            tipKey: "statInactiveRulesTooltip",
          },
        ].map((s) => (
          <div key={s.labelKey} className="bg-card rounded-xl p-4 border border-border shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <p className={`text-2xl font-bold tabular-nums ${s.valueColor}`}>{s.value}</p>
              <div className={`w-9 h-9 rounded-xl ${s.iconBg} flex items-center justify-center shrink-0`}>
                <s.Icon className={`w-4 h-4 ${s.iconColor}`} />
              </div>
            </div>
            <div className="text-[11px] text-muted-foreground mt-2 flex items-center gap-1">
              {t(s.labelKey as Parameters<typeof t>[0])}
              <InfoTooltip text={t(s.tipKey as Parameters<typeof t>[0])} />
            </div>
          </div>
        ))}
      </div>

      {/* Rules table — single flat list, toggle shows on/off state */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </div>
      ) : rules.length === 0 ? (
        <div className="text-center py-20">
          <Shield className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">{t("noRulesYet")}</p>
          {isAdmin && (
            <button onClick={() => setShowModal(true)} className="mt-3 text-blue-600 dark:text-blue-400 text-sm hover:underline">
              {t("createFirstRule")}
            </button>
          )}
        </div>
      ) : (
        <div>
          <div className="bg-card rounded-2xl border border-border overflow-hidden shadow-sm">
            {rules.map((rule, i) => (
              <div
                key={rule.id}
                className={`flex items-center gap-4 px-5 py-4 transition-colors hover:bg-muted/40 ${
                  !rule.is_active ? "opacity-50" : ""
                } ${i < rules.length - 1 ? "border-b border-border" : ""}`}
              >
                {/* Status dot */}
                <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${rule.is_active ? "bg-green-500" : "bg-muted-foreground/30"}`} />

                {/* Name + conditions */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{rule.name}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                    {t("condPrefix")} {renderConditionGroup(rule.conditions, t)}
                  </p>
                </div>

                {/* Badges */}
                <div className="flex items-center gap-2 shrink-0">
                  <ScopeBadge scope={rule.scope} />
                  <ActionBadge action={rule.action} />
                </div>

                {/* Last triggered */}
                <div className="text-[11px] text-muted-foreground w-28 text-right shrink-0">
                  {rule.trigger_count !== "0" ? (
                    <span>{t("triggeredCount", { count: rule.trigger_count, ago: timeAgo(rule.last_triggered_at, t) })}</span>
                  ) : (
                    <span>{t("neverTriggered")}</span>
                  )}
                </div>

                {/* Apple toggle + detail link */}
                <div className="flex items-center gap-3 shrink-0">
                  {isAdmin && (
                    togglingId === rule.id
                      ? <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                      : <AppleToggle on={rule.is_active} onToggle={() => toggleRule(rule.id)} />
                  )}
                  <Link
                    href={`/fleet/rules/${rule.id}`}
                    className="p-1 text-muted-foreground/50 hover:text-foreground transition-colors rounded-lg hover:bg-muted"
                    title={t("viewDetails")}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Archived Rules section */}
      {isAdmin && (
        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
          <button
            onClick={toggleArchiveSection}
            className="w-full flex items-center justify-between px-5 py-4 hover:bg-muted/40 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <Archive className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-medium text-foreground">{t("archivedRulesSection")}</span>
              {archivedRules.length > 0 && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                  {archivedRules.length}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
              <span>{t("archivedRulesHint")}</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${showArchive ? "rotate-180" : ""}`} />
            </div>
          </button>

          {showArchive && (
            <div className="border-t border-border">
              {loadingArchive ? (
                <div className="flex items-center justify-center py-10">
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                </div>
              ) : archivedRules.length === 0 ? (
                <div className="text-center py-10">
                  <p className="text-sm text-muted-foreground">{t("noArchivedRules")}</p>
                </div>
              ) : (
                archivedRules.map((rule, i) => (
                  <div
                    key={rule.id}
                    className={`flex items-center gap-4 px-5 py-4 opacity-60 hover:opacity-80 transition-opacity ${
                      i < archivedRules.length - 1 ? "border-b border-border" : ""
                    }`}
                  >
                    <Archive className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{rule.name}</p>
                      <p className="text-[11px] text-muted-foreground mt-0.5 truncate">
                        {t("condPrefix")} {renderConditionGroup(rule.conditions, t)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <ScopeBadge scope={rule.scope} />
                      <ActionBadge action={rule.action} />
                    </div>
                    <button
                      onClick={() => restoreRule(rule.id)}
                      disabled={restoringId === rule.id}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12px] font-medium transition-colors
                        bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400
                        hover:bg-amber-500/20 disabled:opacity-40"
                    >
                      {restoringId === rule.id
                        ? <Loader2 className="w-3 h-3 animate-spin" />
                        : <RotateCcw className="w-3 h-3" />
                      }
                      {t("restore")}
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {showModal && (
        <NewRuleModal
          onClose={() => setShowModal(false)}
          onSaved={() => { setShowModal(false); loadRules(); }}
        />
      )}
    </div>
  );
}
