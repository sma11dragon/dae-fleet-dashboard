"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Bell, AlertTriangle, AlertCircle, Info,
  CheckCircle2, Trash2, RefreshCw, Loader2, ShieldAlert,
  Bot, X, Car, User, MapPin, Fuel, Clock, CreditCard,
  ExternalLink, ChevronRight, ShieldCheck, BadgeAlert,
} from "lucide-react";
import { useTranslations } from "next-intl";

// ─── Types ───────────────────────────────────────────────────────────────────

interface Alert {
  id: string;
  severity: "info" | "warning" | "critical";
  category: string;
  title: string;
  message: string;
  entity_type: string | null;
  entity_id: string | null;
  is_acknowledged: boolean;
  acknowledged_by_name: string | null;
  acknowledged_at: string | null;
  ai_reason: string | null;
  created_at: string;
}

interface AlertDetail extends Alert {
  // Transaction
  txn_id: string | null;
  txn_ref: string | null;
  txn_fueled_at: string | null;
  txn_fuel_type: string | null;
  txn_liters: string | null;
  txn_amount_myr: string | null;
  txn_is_anomaly: boolean | null;
  txn_anomaly_reason: string | null;
  txn_payment_method: string | null;
  txn_subsidy_eligible: boolean | null;
  // Vehicle
  vehicle_id: string | null;
  vehicle_plate: string | null;
  vehicle_type: string | null;
  vehicle_make: string | null;
  vehicle_model: string | null;
  vehicle_status: string | null;
  vehicle_fuel_capacity_l: string | null;
  // Driver
  driver_id: string | null;
  driver_name: string | null;
  driver_ic: string | null;
  driver_phone: string | null;
  // Station
  station_id: string | null;
  station_name: string | null;
  station_address: string | null;
  station_brand: string | null;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const SEVERITY_META = {
  critical: { icon: AlertCircle,   color: "text-red-400",    bg: "bg-red-500/10 border-red-500/20",     labelKey: "severityCritical" as const },
  warning:  { icon: AlertTriangle, color: "text-amber-400",  bg: "bg-amber-500/10 border-amber-500/20", labelKey: "severityWarning" as const },
  info:     { icon: Info,          color: "text-[var(--dae-blue-400)]",   bg: "bg-[rgba(76,132,255,0.10)] border-[rgba(76,132,255,0.20)]",   labelKey: "severityInfo" as const },
};

const CATEGORY_KEY_MAP: Record<string, string> = {
  anomaly: "categoryAnomaly", policy: "categoryPolicy", wallet: "categoryWallet",
  subsidy: "categorySubsidy", system: "categorySystem",
};

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function fmtDateTime(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-MY", {
    day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function fmtMyr(val: string | null, currency = "MYR") {
  if (!val) return "—";
  return `${currency} ${parseFloat(val).toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function DetailRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-border/40 last:border-0">
      <span className="text-muted-foreground mt-0.5 shrink-0">{icon}</span>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-sm font-medium text-foreground mt-0.5 break-words">{value ?? "—"}</p>
      </div>
    </div>
  );
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60 mb-1 mt-4 first:mt-0">
      {children}
    </p>
  );
}

// ─── Alert Detail Drawer ──────────────────────────────────────────────────────

function AlertDetailDrawer({
  alertId,
  onClose,
  onAction,
}: {
  alertId: string;
  onClose: () => void;
  onAction: (id: string, action: "acknowledge" | "dismiss") => void;
}) {
  const router = useRouter();
  const t = useTranslations("alerts");
  const tCommon = useTranslations("common");
  const [detail, setDetail] = useState<AlertDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/fleet/alerts/${alertId}`)
      .then((r) => r.json())
      .then(setDetail)
      .finally(() => setLoading(false));
  }, [alertId]);

  // Close on Escape
  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") onClose(); }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function doAction(action: "acknowledge" | "dismiss") {
    setActing(true);
    await onAction(alertId, action);
    setActing(false);
    onClose();
  }

  const meta = detail ? (SEVERITY_META[detail.severity as keyof typeof SEVERITY_META] ?? SEVERITY_META.info) : SEVERITY_META.info;
  const Icon = meta.icon;
  const metaLabel = t(meta.labelKey);

  const hasTransaction = detail?.txn_id;
  const hasVehicle     = detail?.vehicle_id;
  const hasDriver      = detail?.driver_id;
  const hasStation     = detail?.station_id;

  // Determine deep-link destinations
  function goToVehicle() {
    if (detail?.vehicle_id) router.push(`/fleet/vehicles/${detail.vehicle_id}`);
  }
  function goToTransactions() {
    if (detail?.vehicle_plate) router.push(`/fleet/transactions?search=${encodeURIComponent(detail.vehicle_plate)}`);
  }
  function goToDriver() {
    if (detail?.driver_id) router.push(`/fleet/drivers/${detail.driver_id}`);
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 z-40 transition-opacity"
        onClick={onClose}
      />

      {/* Drawer */}
      <div className="fixed right-0 top-0 h-full w-full max-w-md bg-card border-l border-border z-50 flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className={`flex items-start gap-3 p-4 border-b border-border ${meta.bg}`}>
          <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${meta.color}`} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-semibold text-foreground">{detail?.title ?? "Loading…"}</span>
              {detail && (
                <span className="text-xs px-1.5 py-0.5 rounded bg-black/20 text-muted-foreground">
                  {t((CATEGORY_KEY_MAP[detail.category] ?? "categorySystem") as Parameters<typeof t>[0])}
                </span>
              )}
              <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${meta.bg} ${meta.color}`}>
                {metaLabel}
              </span>
            </div>
            {detail && (
              <p className="text-xs text-muted-foreground mt-1">{timeAgo(detail.created_at)}</p>
            )}
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-muted/50 text-muted-foreground transition-colors shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-1">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : !detail ? (
            <p className="text-sm text-muted-foreground text-center py-8">{t("failedToLoad")}</p>
          ) : (
            <>
              {/* Alert message */}
              <SectionHeading>{t("detailTitle")}</SectionHeading>
              <div className="bg-muted/30 rounded-lg px-4 py-3 space-y-1">
                <p className="text-sm text-foreground leading-relaxed">{detail.message}</p>
                {detail.ai_reason && (
                  <div className="flex items-start gap-2 pt-2 border-t border-border/40 mt-2">
                    <Bot className="w-3.5 h-3.5 text-[var(--dae-blue-400)] mt-0.5 shrink-0" />
                    <p className="text-xs text-[var(--dae-blue-400)]/90 leading-relaxed">{detail.ai_reason}</p>
                  </div>
                )}
              </div>
              <DetailRow icon={<Clock className="w-3.5 h-3.5" />} label={t("alertRaised")} value={fmtDateTime(detail.created_at)} />
              {detail.is_acknowledged && (
                <DetailRow
                  icon={<CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                  label={t("acknowledgedLabel")}
                  value={`${fmtDateTime(detail.acknowledged_at)} — ${detail.acknowledged_by_name ?? "unknown"}`}
                />
              )}

              {/* Transaction details */}
              {hasTransaction && (
                <>
                  <SectionHeading>{t("sectionTransaction")}</SectionHeading>
                  <div className="bg-muted/20 rounded-lg px-4 divide-y divide-border/40">
                    <DetailRow icon={<Fuel className="w-3.5 h-3.5" />}   label={t("fuelingTime")}   value={fmtDateTime(detail.txn_fueled_at)} />
                    <DetailRow icon={<Fuel className="w-3.5 h-3.5" />}   label={t("volumeFuel")}  value={detail.txn_liters ? `${parseFloat(detail.txn_liters).toFixed(1)} L · ${detail.txn_fuel_type ?? "—"}` : "—"} />
                    <DetailRow icon={<CreditCard className="w-3.5 h-3.5" />} label={t("amount")}      value={fmtMyr(detail.txn_amount_myr, tCommon("currencyCode"))} />
                    <DetailRow icon={<CreditCard className="w-3.5 h-3.5" />} label={t("payment")}     value={detail.txn_payment_method ?? "—"} />
                    {detail.txn_ref && (
                      <DetailRow icon={<Info className="w-3.5 h-3.5" />} label={t("reference")}      value={<code className="text-xs font-mono">{detail.txn_ref}</code>} />
                    )}
                    {detail.txn_is_anomaly && (
                      <DetailRow
                        icon={<BadgeAlert className="w-3.5 h-3.5 text-red-400" />}
                        label={t("anomalyFlag")}
                        value={<span className="text-red-400 text-xs">{detail.txn_anomaly_reason ?? t("flaggedAnomaly")}</span>}
                      />
                    )}
                    {detail.txn_subsidy_eligible === true && (
                      <DetailRow icon={<ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />} label={t("subsidyEligible")} value={<span className="text-emerald-400 text-xs">{t("subsidyEligible")}</span>} />
                    )}
                  </div>
                </>
              )}

              {/* Vehicle details */}
              {hasVehicle && (
                <>
                  <SectionHeading>{t("sectionVehicle")}</SectionHeading>
                  <div className="bg-muted/20 rounded-lg px-4 divide-y divide-border/40">
                    <DetailRow icon={<Car className="w-3.5 h-3.5" />} label={t("plateNumber")}   value={<span className="font-mono font-bold">{detail.vehicle_plate}</span>} />
                    <DetailRow icon={<Car className="w-3.5 h-3.5" />} label={t("vehicleLabel")}         value={`${detail.vehicle_make ?? ""} ${detail.vehicle_model ?? ""} · ${detail.vehicle_type ?? ""}`.trim() || "—"} />
                    {detail.vehicle_status && (
                      <DetailRow icon={<Car className="w-3.5 h-3.5" />} label={t("vehicleStatus")}       value={
                        <span className={`text-xs font-semibold ${
                          detail.vehicle_status === "active" ? "text-emerald-400" :
                          detail.vehicle_status === "idle"   ? "text-amber-400"   : "text-red-400"
                        }`}>
                          {detail.vehicle_status.charAt(0).toUpperCase() + detail.vehicle_status.slice(1)}
                        </span>
                      } />
                    )}
                    {detail.vehicle_fuel_capacity_l && (
                      <DetailRow icon={<Fuel className="w-3.5 h-3.5" />} label={t("tankCapacity")} value={`${detail.vehicle_fuel_capacity_l} L`} />
                    )}
                  </div>
                </>
              )}

              {/* Driver details */}
              {hasDriver && (
                <>
                  <SectionHeading>{t("sectionDriver")}</SectionHeading>
                  <div className="bg-muted/20 rounded-lg px-4 divide-y divide-border/40">
                    <DetailRow icon={<User className="w-3.5 h-3.5" />} label={t("driverName")}   value={detail.driver_name} />
                    {detail.driver_ic && (
                      <DetailRow icon={<User className="w-3.5 h-3.5" />} label={t("icNumber")} value={<code className="text-xs font-mono">{detail.driver_ic}</code>} />
                    )}
                    {detail.driver_phone && (
                      <DetailRow icon={<User className="w-3.5 h-3.5" />} label={t("phone")} value={detail.driver_phone} />
                    )}
                  </div>
                </>
              )}

              {/* Station details */}
              {hasStation && (
                <>
                  <SectionHeading>{t("sectionStation")}</SectionHeading>
                  <div className="bg-muted/20 rounded-lg px-4 divide-y divide-border/40">
                    <DetailRow icon={<MapPin className="w-3.5 h-3.5" />} label={t("stationLabel")}  value={detail.station_name} />
                    {detail.station_brand && (
                      <DetailRow icon={<MapPin className="w-3.5 h-3.5" />} label={t("brand")}  value={detail.station_brand} />
                    )}
                    {detail.station_address && (
                      <DetailRow icon={<MapPin className="w-3.5 h-3.5" />} label={t("address")} value={detail.station_address} />
                    )}
                  </div>
                </>
              )}

              {/* Deep links */}
              {(hasVehicle || hasTransaction || hasDriver) && (
                <>
                  <SectionHeading>{t("sectionInvestigate")}</SectionHeading>
                  <div className="space-y-1.5">
                    {hasVehicle && (
                      <button
                        onClick={goToVehicle}
                        className="w-full flex items-center justify-between px-3 py-2.5 bg-muted/30 hover:bg-primary/10 hover:border-primary/30 border border-border/50 rounded-lg text-sm font-medium text-foreground transition-colors group"
                      >
                        <span className="flex items-center gap-2">
                          <Car className="w-4 h-4 text-primary" />
                          {t("viewVehicleProfile", { plate: detail.vehicle_plate ?? "" })}
                        </span>
                        <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary" />
                      </button>
                    )}
                    {hasTransaction && hasVehicle && (
                      <button
                        onClick={goToTransactions}
                        className="w-full flex items-center justify-between px-3 py-2.5 bg-muted/30 hover:bg-primary/10 hover:border-primary/30 border border-border/50 rounded-lg text-sm font-medium text-foreground transition-colors group"
                      >
                        <span className="flex items-center gap-2">
                          <ExternalLink className="w-4 h-4 text-primary" />
                          {t("transactionHistory", { plate: detail.vehicle_plate ?? "" })}
                        </span>
                        <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary" />
                      </button>
                    )}
                    {hasDriver && (
                      <button
                        onClick={goToDriver}
                        className="w-full flex items-center justify-between px-3 py-2.5 bg-muted/30 hover:bg-primary/10 hover:border-primary/30 border border-border/50 rounded-lg text-sm font-medium text-foreground transition-colors group"
                      >
                        <span className="flex items-center gap-2">
                          <User className="w-4 h-4 text-primary" />
                          {t("driverProfile", { name: detail.driver_name ?? "" })}
                        </span>
                        <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary" />
                      </button>
                    )}
                    {detail.category === "wallet" && (
                      <button
                        onClick={() => router.push("/fleet/wallet")}
                        className="w-full flex items-center justify-between px-3 py-2.5 bg-muted/30 hover:bg-primary/10 hover:border-primary/30 border border-border/50 rounded-lg text-sm font-medium text-foreground transition-colors group"
                      >
                        <span className="flex items-center gap-2">
                          <CreditCard className="w-4 h-4 text-primary" />
                          {t("walletLedger")}
                        </span>
                        <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary" />
                      </button>
                    )}
                    {detail.category === "subsidy" && (
                      <button
                        onClick={() => router.push("/fleet/subsidies")}
                        className="w-full flex items-center justify-between px-3 py-2.5 bg-muted/30 hover:bg-primary/10 hover:border-primary/30 border border-border/50 rounded-lg text-sm font-medium text-foreground transition-colors group"
                      >
                        <span className="flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-primary" />
                          {t("subsidyClaims")}
                        </span>
                        <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary" />
                      </button>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>

        {/* Footer actions */}
        {detail && !detail.is_acknowledged && (
          <div className="border-t border-border p-4 flex items-center gap-2">
            <button
              onClick={() => void doAction("acknowledge")}
              disabled={acting}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 text-emerald-400 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
            >
              {acting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              {t("acknowledge")}
            </button>
            <button
              onClick={() => void doAction("dismiss")}
              disabled={acting}
              className="flex items-center justify-center gap-2 px-3 py-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              {t("dismiss")}
            </button>
          </div>
        )}
      </div>
    </>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function AlertsPage() {
  const t = useTranslations("alerts");
  const tCommon = useTranslations("common");
  const [alerts, setAlerts]         = useState<Alert[]>([]);
  const [total, setTotal]           = useState(0);
  const [loading, setLoading]       = useState(true);
  const [scanning, setScanning]     = useState(false);
  const [filter, setFilter]         = useState<"all" | "unread" | "critical">("all");
  const [actionId, setActionId]     = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const fetchAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "100" });
      if (filter === "unread")   params.set("acknowledged", "false");
      if (filter === "critical") params.set("severity", "critical");

      const res = await fetch(`/api/fleet/alerts?${params}`);
      const data = await res.json() as { alerts: Alert[]; total: number };
      setAlerts(data.alerts ?? []);
      setTotal(data.total ?? 0);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { void fetchAlerts(); }, [fetchAlerts]);

  async function runAnomalyScan() {
    setScanning(true);
    try {
      const res = await fetch("/api/fleet/ai/anomaly", { method: "POST" });
      const data = await res.json() as { flagged: number; alertsCreated: number; message?: string };
      alert(data.message ?? `Scan complete — ${data.flagged} anomalies found, ${data.alertsCreated} new alerts created`);
      void fetchAlerts();
    } finally {
      setScanning(false);
    }
  }

  async function handleAction(id: string, action: "acknowledge" | "dismiss") {
    setActionId(id);
    try {
      await fetch("/api/fleet/alerts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      void fetchAlerts();
    } finally {
      setActionId(null);
    }
  }

  const unreadCount = alerts.filter(a => !a.is_acknowledged).length;

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center">
            <Bell className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
              {t("title")}
              {unreadCount > 0 && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-red-500 text-white">{unreadCount}</span>
              )}
            </h1>
            <p className="text-sm text-muted-foreground">{t("subtitle", { total })}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => void runAnomalyScan()}
            disabled={scanning}
            className="flex items-center gap-2 px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Bot className="w-4 h-4" />}
            {t("runAiScan")}
          </button>
          <button
            onClick={() => void fetchAlerts()}
            disabled={loading}
            className="p-2 rounded-lg border border-border hover:bg-muted transition-colors text-muted-foreground"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 p-1 bg-muted rounded-lg w-fit">
        {(["all", "unread", "critical"] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-1.5 text-sm rounded-md transition-colors ${
              filter === f ? "bg-card text-foreground shadow-sm font-medium" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t(f === "all" ? "filterAll" : f === "unread" ? "filterUnread" : "filterCritical")}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : alerts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
          <div className="w-14 h-14 rounded-2xl bg-green-500/10 flex items-center justify-center">
            <ShieldAlert className="w-7 h-7 text-green-400" />
          </div>
          <p className="text-base font-medium text-foreground">{t("allClearTitle")}</p>
          <p className="text-sm text-muted-foreground">{t("allClearBody")}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {alerts.map(alert => {
            const meta = SEVERITY_META[alert.severity] ?? SEVERITY_META.info;
            const Icon = meta.icon;
            const isActing = actionId === alert.id;
            const hasEntity = !!alert.entity_id;

            return (
              <div
                key={alert.id}
                onClick={() => setSelectedId(alert.id)}
                className={`flex gap-4 p-4 rounded-xl border transition-all cursor-pointer ${meta.bg} ${
                  alert.is_acknowledged ? "opacity-60" : ""
                } hover:brightness-110 hover:shadow-md`}
              >
                <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${meta.color}`} />

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-foreground">{alert.title}</span>
                        <span className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                          {CATEGORY_KEY_MAP[alert.category] ? t(CATEGORY_KEY_MAP[alert.category] as Parameters<typeof t>[0]) : alert.category}
                        </span>
                        {alert.is_acknowledged && (
                          <span className="text-xs px-1.5 py-0.5 rounded bg-green-500/10 text-green-400 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> {t("acknowledged")}
                          </span>
                        )}
                        {hasEntity && (
                          <span className="text-xs text-muted-foreground/60 flex items-center gap-1">
                            <ChevronRight className="w-3 h-3" /> {t("clickToInvestigate")}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground mt-0.5 leading-relaxed">{alert.message}</p>
                      {alert.ai_reason && (
                        <div className="mt-2 flex items-start gap-1.5 text-xs text-[var(--dae-blue-400)]/80">
                          <Bot className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                          <span>{alert.ai_reason}</span>
                        </div>
                      )}
                      <p className="text-xs text-muted-foreground/60 mt-2">
                        {timeAgo(alert.created_at)}
                        {alert.is_acknowledged && alert.acknowledged_by_name && (
                          <> · {t("acknowledgedBy", { name: alert.acknowledged_by_name })}</>
                        )}
                      </p>
                    </div>

                    {/* Inline actions — stop propagation so clicking them doesn't open drawer */}
                    {!alert.is_acknowledged && (
                      <div
                        className="flex items-center gap-1.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => void handleAction(alert.id, "acknowledge")}
                          disabled={isActing}
                          title={t("acknowledge")}
                          className="p-1.5 rounded-lg hover:bg-green-500/20 text-green-400 transition-colors disabled:opacity-50"
                        >
                          {isActing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={() => void handleAction(alert.id, "dismiss")}
                          disabled={isActing}
                          title={t("dismiss")}
                          className="p-1.5 rounded-lg hover:bg-red-500/20 text-red-400 transition-colors disabled:opacity-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail drawer */}
      {selectedId && (
        <AlertDetailDrawer
          alertId={selectedId}
          onClose={() => setSelectedId(null)}
          onAction={handleAction}
        />
      )}
    </div>
  );
}
