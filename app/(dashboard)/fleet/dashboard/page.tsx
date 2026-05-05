"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Car, Users, Wallet, ShieldAlert,
  RefreshCw, MapPin, Fuel, TrendingUp, BadgePercent, BarChart3,
  Search, Shield, ChevronDown,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { KPICard }    from "@/components/shared/KPICard";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { VehicleDrawer } from "@/components/fleet/VehicleDrawer";
import type { VehiclePin, StationPin } from "@/components/maps/VehicleMap";

// Leaflet map is browser-only
const VehicleMap = dynamic(
  () => import("@/components/maps/VehicleMap").then((m) => m.VehicleMap),
  { ssr: false, loading: () => <MapPlaceholder text="Loading map…" /> }
);

// ─── Types ──────────────────────────────────────────────────────────────────

interface Metrics {
  activeVehicles:   number;
  totalVehicles:    number;
  driversOnDuty:    number;
  totalDrivers:     number;
  spendToday:       number;
  policyViolations: number;
}

interface Vehicle extends VehiclePin {
  fuel_type:           string;
  odometer_km:         string | null;
  driver_status:       string | null;
  last_fueled_at:      string | null;
  last_spend_myr:      string | null;
  last_fuel_type:      string | null;
  last_liters:         string | null;
  last_station_name:   string | null;
  has_anomaly:         boolean;
  last_anomaly_reason: string | null;
  policy_name:         string | null;
}

interface Transaction {
  id: string;
  fueled_at: string;
  plate: string | null;
  driver_name: string | null;
  station_name: string | null;
  fuel_type: string;
  liters: string;
  unit_price_myr: string;
  total_myr: string;
  payment_method: string;
  subsidy_eligible: boolean;
  odometer_km: string | null;
  is_anomaly: boolean;
  anomaly_reason: string | null;
}

interface Wallet {
  id: string;
  balance_myr: string;
  credit_limit_myr: string;
  low_balance_alert: string;
}

interface LedgerEntry {
  id: string;
  type: string;
  amount_myr: string;
  note: string | null;
  created_at: string;
}

interface SubsidyData {
  claimedMtd:    number;
  claimedCount:  number;
  pendingAmount: number;
  pendingCount:  number;
  eligibleMtd:   number;
  utilizationPct: number;
}

interface BenchmarkData {
  overallScore:        number;
  fuelEfficiencyScore: number;
  complianceScore:     number;
  subsidyCaptureScore: number;
  idleTimeScore:       number;
  snapshotDate:        string | null;
  industryAvgScore:    number;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

function fmtMyr(n: number, currency = "MYR") {
  return `${currency} ${n.toLocaleString("en-MY", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-MY", {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

function ScoreRing({ score, label, size = 56 }: { score: number; label: string; size?: number }) {
  const r = (size - 8) / 2;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  const color = score >= 75 ? "#10B981" : score >= 50 ? "#F59E0B" : "#EF4444";

  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="hsl(var(--border))" strokeWidth={6} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={color} strokeWidth={6}
          strokeDasharray={`${dash} ${circ - dash}`}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <text
          x={size / 2} y={size / 2 + 4}
          textAnchor="middle" fontSize={12} fontWeight="700"
          fill="currentColor"
        >
          {score}
        </text>
      </svg>
      <span className="text-[10px] text-muted-foreground text-center leading-tight">{label}</span>
    </div>
  );
}

function statusColor(pct: number) {
  return pct >= 70 ? "#10B981" : pct >= 40 ? "#F59E0B" : "#EF4444";
}

function RatioRing({ value, total, size = 68, color: colorOverride }: { value: number; total: number; size?: number; color?: string }) {
  const pct = total > 0 ? value / total : 0;
  const color = colorOverride ?? (pct >= 0.7 ? "#10B981" : pct >= 0.4 ? "#F59E0B" : "#EF4444");
  const r = (size - 12) / 2;
  const circ = 2 * Math.PI * r;
  const dash = pct * circ;
  const cx = size / 2, cy = size / 2;
  return (
    <svg width={size} height={size} style={{ flexShrink: 0 }}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--border)" strokeWidth={7} />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={7}
        strokeDasharray={`${dash} ${circ - dash}`} strokeLinecap="round"
        transform={`rotate(-90 ${cx} ${cy})`} />
      <text x={cx} y={cy + 5} textAnchor="middle" fontSize={size > 60 ? 14 : 12} fontWeight="800" fill={color}>
        {value}
      </text>
    </svg>
  );
}

function MapPlaceholder({ text }: { text: string }) {
  return (
    <div className="w-full h-full flex items-center justify-center text-muted-foreground text-sm">{text}</div>
  );
}

function UtilBar({ pct }: { pct: number }) {
  const color = pct >= 80 ? "#10B981" : pct >= 50 ? "#F59E0B" : "#3B82F6";
  return (
    <div className="w-full bg-muted rounded-full h-2.5 overflow-hidden mt-2">
      <div
        className="h-full rounded-full transition-all duration-700"
        style={{ width: `${Math.min(pct, 100)}%`, background: color }}
      />
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function FleetDashboardPage() {
  const t = useTranslations("fleetDashboard");
  const tCommon = useTranslations("common");
  const [metrics,   setMetrics]   = useState<Metrics | null>(null);
  const [vehicles,  setVehicles]  = useState<Vehicle[]>([]);
  const [txns,      setTxns]      = useState<Transaction[]>([]);
  const [wallet,    setWallet]    = useState<Wallet | null>(null);
  const [ledger,    setLedger]    = useState<LedgerEntry[]>([]);
  const [subsidies, setSubsidies] = useState<SubsidyData | null>(null);
  const [benchmark, setBenchmark] = useState<BenchmarkData | null>(null);
  const [loading,   setLoading]   = useState(true);
  const [txSearch,  setTxSearch]  = useState("");
  const [txLimit,   setTxLimit]   = useState(20);
  const [showLimitMenu, setShowLimitMenu] = useState(false);
  const [customLimit, setCustomLimit] = useState("");
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [stations, setStations] = useState<StationPin[]>([]);
  const limitMenuRef = useRef<HTMLDivElement>(null);

  // Close limit dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (limitMenuRef.current && !limitMenuRef.current.contains(e.target as Node)) {
        setShowLimitMenu(false);
      }
    }
    if (showLimitMenu) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [showLimitMenu]);

  const fetchAll = useCallback(async (search = "", limit = 20) => {
    setLoading(true);
    const [mRes, vRes, tRes, wRes, sRes, bRes, stRes] = await Promise.all([
      fetch("/api/fleet/metrics"),
      fetch("/api/fleet/vehicles"),
      fetch(`/api/fleet/transactions?limit=${limit}&search=${encodeURIComponent(search)}`),
      fetch("/api/fleet/wallet"),
      fetch("/api/fleet/subsidies"),
      fetch("/api/fleet/benchmarks"),
      fetch("/api/fleet/stations"),
    ]);

    if (mRes.ok) setMetrics(await mRes.json());
    if (vRes.ok) { const d = await vRes.json(); setVehicles(d.vehicles); }
    if (tRes.ok) { const d = await tRes.json(); setTxns(d.transactions); }
    if (wRes.ok) { const d = await wRes.json(); setWallet(d.wallet); setLedger(d.recentLedger ?? []); }
    if (sRes.ok) setSubsidies(await sRes.json());
    if (bRes.ok) setBenchmark(await bRes.json());
    if (stRes.ok) { const d = await stRes.json(); setStations(d.stations ?? []); }
    setLoading(false);
  }, []);

  useEffect(() => { fetchAll("", txLimit); }, [fetchAll, txLimit]);

  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => {
      fetchAll(txSearch, txLimit);
    }, 400);
    return () => clearTimeout(t);
  }, [txSearch, txLimit, fetchAll]);

  // ─── Transaction table columns ───────────────────────────────────────────

  const txCols: Column<Transaction>[] = [
    {
      key: "fueled_at", header: t("txColDateTime"), sortable: true,
      render: (row) => <span className="font-mono text-xs">{fmtDate(row.fueled_at)}</span>,
    },
    {
      key: "plate", header: t("txColVehicle"),
      render: (row) => (
        <div>
          <p className="font-mono font-medium text-foreground">{row.plate ?? "—"}</p>
          <p className="text-xs text-muted-foreground">{row.driver_name ?? "—"}</p>
        </div>
      ),
    },
    {
      key: "station_name", header: t("txColStation"),
      render: (row) => <span className="text-sm">{row.station_name ?? "—"}</span>,
    },
    {
      key: "fuel_type", header: t("txColFuel"),
      render: (row) => (
        <div className="text-xs">
          <p className="capitalize font-medium text-foreground">{row.fuel_type}</p>
          <p className="text-muted-foreground">{parseFloat(row.liters).toFixed(1)}L</p>
        </div>
      ),
    },
    {
      key: "total_myr", header: t("txColAmount"), sortable: true,
      render: (row) => (
        <div className="text-right">
          <p className="font-mono font-medium text-foreground">
            {parseFloat(row.total_myr).toFixed(2)}
          </p>
          {row.subsidy_eligible && (
            <span className="text-[10px] text-emerald-400 font-medium">{t("subsidyBadge")}</span>
          )}
        </div>
      ),
    },
    {
      key: "is_anomaly", header: t("txColStatus"),
      render: (row) => row.is_anomaly
        ? <span className="text-xs text-red-400 flex items-center gap-1">⚠ {row.anomaly_reason ?? t("txAnomaly")}</span>
        : <span className="text-xs text-emerald-400">{t("txOk")}</span>,
    },
  ];

  // Vehicles shown on map — filtered by search text (plate / driver)
  const mapVehicles = txSearch.trim()
    ? vehicles.filter((v) => {
        const s = txSearch.toLowerCase();
        return (
          v.plate.toLowerCase().includes(s) ||
          (v.driver_name ?? "").toLowerCase().includes(s)
        );
      })
    : vehicles;

  // IDs of vehicles with suspected fuel drain (most recent tx is anomaly)
  const fuelDrainIds = new Set(vehicles.filter((v) => v.has_anomaly).map((v) => v.id));

  const walletBalance  = parseFloat(wallet?.balance_myr  ?? "0");
  const walletLimit    = parseFloat(wallet?.credit_limit_myr ?? "1");
  const walletLow      = parseFloat(wallet?.low_balance_alert ?? "0");
  const walletUsedPct  = Math.round((walletBalance / walletLimit) * 100);
  const isLowBalance   = walletLow > 0 && walletBalance <= walletLow;

  const vehiclePct = metrics && (metrics.totalVehicles ?? 0) > 0
    ? Math.round(((metrics.activeVehicles ?? 0) / (metrics.totalVehicles ?? 1)) * 100) : 0;
  const driverPct = metrics && (metrics.totalDrivers ?? 0) > 0
    ? Math.round(((metrics.driversOnDuty ?? 0) / (metrics.totalDrivers ?? 1)) * 100) : 0;
  const violationCount = metrics?.policyViolations ?? 0;

  return (
    <div className="space-y-5">

      {/* ── Section: Live Overview ── */}
      <div className="section-header">
        <span className="section-header-title">{t("liveOverview")}</span>
        <button
          onClick={() => fetchAll(txSearch)}
          className="flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground border border-border rounded-lg px-2.5 py-1 hover:bg-accent/30 transition-colors"
        >
          <RefreshCw className="w-3 h-3" />
          {tCommon("refresh")}
        </button>
      </div>

      {/* ── KPI Row — Status Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">

        {/* Active Vehicles */}
        <div className="fleet-card" style={{ borderLeft: "3px solid #4C84FF" }}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.08em] flex items-center gap-1">
              {t("activeVehicles")} <InfoTooltip text={t("activeVehiclesTooltip")} />
            </span>
            <Car className="w-4 h-4" style={{ color: "#4C84FF" }} />
          </div>
          {loading ? <div className="h-14 animate-pulse bg-muted/30 rounded" /> : (
            <div className="flex items-center gap-3">
              <RatioRing value={metrics?.activeVehicles ?? 0} total={metrics?.totalVehicles ?? 1} color="#4C84FF" />
              <div>
                <p className="text-[11px] font-semibold mb-0.5" style={{ color: "#4C84FF" }}>
                  {vehiclePct >= 70 ? t("fleetHealthy") : vehiclePct >= 40 ? t("moderateActivity") : t("lowActivity")}
                </p>
                <p className="text-xs text-muted-foreground">{t("pctOfTotal", { pct: vehiclePct, total: metrics?.totalVehicles ?? 0 })}</p>
              </div>
            </div>
          )}
        </div>

        {/* Drivers On Duty */}
        <div className="fleet-card" style={{ borderLeft: `3px solid ${statusColor(driverPct)}` }}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.08em] flex items-center gap-1">
              {t("driversOnDuty")} <InfoTooltip text={t("driversOnDutyTooltip")} />
            </span>
            <Users className="w-4 h-4" style={{ color: statusColor(driverPct) }} />
          </div>
          {loading ? <div className="h-14 animate-pulse bg-muted/30 rounded" /> : (
            <div className="flex items-center gap-3">
              <RatioRing value={metrics?.driversOnDuty ?? 0} total={metrics?.totalDrivers ?? 1} />
              <div>
                <p className="text-[11px] font-semibold mb-0.5" style={{ color: statusColor(driverPct) }}>
                  {driverPct >= 70 ? t("fullCoverage") : driverPct >= 40 ? t("partialCoverage") : t("understaffed")}
                </p>
                <p className="text-xs text-muted-foreground">{t("pctOfTotal", { pct: driverPct, total: metrics?.totalDrivers ?? 0 })}</p>
              </div>
            </div>
          )}
        </div>

        {/* Spend Today */}
        <div className="fleet-card" style={{ borderLeft: "3px solid var(--dae-yellow)" }}>
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.08em] flex items-center gap-1">
              {t("spendToday")} <InfoTooltip text={t("spendTodayTooltip")} />
            </span>
            <Wallet className="w-4 h-4" style={{ color: "var(--dae-yellow)" }} />
          </div>
          {loading ? <div className="h-14 animate-pulse bg-muted/30 rounded" /> : (
            <div>
              <p className="text-[1.6rem] font-bold tabular-nums leading-none text-foreground mb-1">
                {fmtMyr(metrics?.spendToday ?? 0, tCommon("currencyCode"))}
              </p>
              <p className="text-xs text-muted-foreground">{t("todaysFuelSpend")}</p>
            </div>
          )}
        </div>

        {/* Policy Violations */}
        <div
          className="fleet-card"
          style={{
            borderLeft: `3px solid ${violationCount > 0 ? "#EF4444" : "#10B981"}`,
            background: violationCount > 0 ? "rgba(239,68,68,0.04)" : undefined,
          }}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.08em] flex items-center gap-1">
              {t("policyViolations")} <InfoTooltip text={t("policyViolationsTooltip")} />
            </span>
            <ShieldAlert className="w-4 h-4" style={{ color: violationCount > 0 ? "#EF4444" : "#10B981" }} />
          </div>
          {loading ? <div className="h-14 animate-pulse bg-muted/30 rounded" /> : (
            <div>
              <p className="text-[1.6rem] font-bold tabular-nums leading-none mb-1"
                style={{ color: violationCount > 0 ? "#EF4444" : "#10B981" }}>
                {violationCount > 0 ? violationCount : "✓"}
              </p>
              <p className="text-xs font-medium" style={{ color: violationCount > 0 ? "#EF4444" : "#10B981" }}>
                {violationCount > 0
                  ? t(violationCount === 1 ? "needsAttention_one" : "needsAttention_other", { count: violationCount })
                  : t("allClear")}
              </p>
            </div>
          )}
        </div>

      </div>

      {/* ── Section: Fleet Map & Insights ── */}
      <div className="section-header">
        <span className="section-header-title">{t("fleetMapInsights")}</span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">

        {/* Live Fleet Map — 2 cols */}
        <div className="xl:col-span-2 fleet-card flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <MapPin className="w-4 h-4 text-muted-foreground" />
              {t("liveFleetMap")}
              <InfoTooltip text={t("liveFleetMapTooltip")} />
            </h2>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" /> {t("mapLegendActive")}</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> {t("mapLegendIdle")}</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-zinc-500 inline-block" /> {t("mapLegendOffline")}</span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-400 inline-block" /> {t("mapLegendSuspended")}</span>
            </div>
          </div>
          <div className="flex-1 min-h-[360px] rounded-lg overflow-hidden border border-border bg-muted/10">
            {!loading ? (
              <VehicleMap
                vehicles={mapVehicles}
                onSelectVehicle={(id) => setSelectedVehicleId(id)}
                fuelDrainIds={fuelDrainIds}
                stations={stations}
              />
            ) : (
              <MapPlaceholder text={t("loading")} />
            )}
          </div>
          {/* Vehicle status legend (compact list) */}
          {!loading && mapVehicles.length > 0 && (
            <div className="mt-3 grid grid-cols-2 gap-1 max-h-28 overflow-y-auto">
              {mapVehicles.map((v) => (
                <button
                  key={v.id}
                  onClick={() => setSelectedVehicleId(v.id)}
                  className="flex items-center gap-2 text-xs px-2 py-1 rounded hover:bg-accent/30 text-left transition-colors"
                >
                  <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                    v.status === "active"    ? "bg-emerald-400" :
                    v.status === "idle"      ? "bg-amber-400"   :
                    v.status === "suspended" ? "bg-red-400"     : "bg-zinc-500"
                  }`} />
                  <span className="font-mono text-foreground">{v.plate}</span>
                  <span className="text-muted-foreground truncate">{v.driver_name ?? tCommon("unassigned")}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right column — 3 moat widgets stacked */}
        <div className="flex flex-col gap-4">

          {/* Moat 1 — Wallet */}
          <div className="fleet-card flex-1" style={{ borderLeft: `3px solid ${isLowBalance ? "#EF4444" : "#10B981"}` }}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.08em] flex items-center gap-1">
                <Wallet className="w-3.5 h-3.5" />
                {t("walletBalance")}
                <InfoTooltip text={t("walletTooltip")} />
              </h2>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                style={{
                  background: isLowBalance ? "rgba(239,68,68,0.12)" : "rgba(16,185,129,0.12)",
                  color: isLowBalance ? "#EF4444" : "#10B981",
                }}>
                {isLowBalance ? t("walletLow") : t("walletHealthy")}
              </span>
            </div>
            {loading ? (
              <div className="h-20 animate-pulse bg-muted/30 rounded" />
            ) : wallet ? (
              <>
                <p className="text-[1.6rem] font-bold tabular-nums leading-none mb-1"
                  style={{ color: isLowBalance ? "#EF4444" : "var(--foreground)" }}>
                  {fmtMyr(walletBalance, tCommon("currencyCode"))}
                </p>
                <div className="mb-3">
                  <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                    <span>{t("vsCreditLimit")}</span>
                    <span className="font-semibold text-foreground">{walletUsedPct}%</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${Math.min(walletUsedPct, 100)}%`,
                        background: walletUsedPct >= 50 ? "#10B981" : walletUsedPct >= 25 ? "#F59E0B" : "#EF4444",
                      }} />
                  </div>
                </div>
                <div className="space-y-0.5">
                  {ledger.slice(0, 5).map((entry) => (
                    <Link
                      key={entry.id}
                      href="/fleet/wallet"
                      className="flex items-center justify-between py-1.5 px-1.5 rounded-lg hover:bg-muted/40 transition-colors group"
                    >
                      <div className="flex items-start gap-1.5 min-w-0">
                        <span className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1"
                          style={{ background: entry.type === "topup" ? "#10B981" : "var(--muted-foreground)" }} />
                        <div className="min-w-0">
                          <p className="text-xs text-foreground/80 truncate leading-tight">
                            {entry.note === "Weekly fuel debits" ? t("noteWeeklyFuelDebits")
                              : (entry.note === "Emergency top-up" || entry.note === "Emergency top up") ? t("noteEmergencyTopUp")
                              : entry.note ?? (entry.type === "topup" ? t("topUp") : t("fuelDebit"))}
                          </p>
                          <p className="text-[10px] text-muted-foreground leading-tight">
                            {entry.created_at
                              ? new Date(entry.created_at).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" })
                              : "—"}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <span className="font-mono text-xs font-semibold tabular-nums"
                          style={{ color: entry.type === "topup" ? "#10B981" : "var(--foreground)" }}>
                          {entry.type === "topup" ? "+" : "−"}{parseFloat(entry.amount_myr).toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <span className="text-muted-foreground/40 group-hover:text-muted-foreground transition-colors text-[10px]">›</span>
                      </div>
                    </Link>
                  ))}
                  <Link href="/fleet/wallet" className="block text-center text-[10px] text-muted-foreground hover:text-foreground pt-1 transition-colors">
                    {t("viewFullLedger")}
                  </Link>
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{t("noWallet")}</p>
            )}
          </div>

          {/* Moat 2 — Subsidy Tracker */}
          <div className="fleet-card flex-1"
            style={{ borderLeft: `3px solid ${subsidies ? statusColor(subsidies.utilizationPct) : "#6B7280"}` }}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.08em] flex items-center gap-1">
                <BadgePercent className="w-3.5 h-3.5" />
                {t("subsidyMtd")}
                <InfoTooltip text={t("subsidyTooltip")} />
              </h2>
              {subsidies && (
                <span className="text-[10px] font-semibold" style={{ color: statusColor(subsidies.utilizationPct) }}>
                  {t("pctCaptured", { pct: subsidies.utilizationPct })}
                </span>
              )}
            </div>
            {loading ? (
              <div className="h-20 animate-pulse bg-muted/30 rounded" />
            ) : subsidies ? (
              <div className="flex items-start gap-3">
                <RatioRing value={subsidies.utilizationPct} total={100} size={64} />
                <div className="flex-1 space-y-1.5 pt-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">{t("claimed")}</span>
                    <span className="font-mono font-semibold" style={{ color: "#10B981" }}>{fmtMyr(subsidies.claimedMtd, tCommon("currencyCode"))}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">{t("eligible")}</span>
                    <span className="font-mono text-muted-foreground">{fmtMyr(subsidies.eligibleMtd, tCommon("currencyCode"))}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted-foreground">{t("pending")}</span>
                    <span className="font-mono font-semibold" style={{ color: "#F59E0B" }}>{fmtMyr(subsidies.pendingAmount, tCommon("currencyCode"))}</span>
                  </div>
                  <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden mt-1">
                    <div className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${Math.min(subsidies.utilizationPct, 100)}%`,
                        background: statusColor(subsidies.utilizationPct),
                      }} />
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">{t("noSubsidyData")}</p>
            )}
          </div>

          {/* Moat 3 — Benchmark Teaser */}
          <div className="fleet-card flex-1">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-4">
              <BarChart3 className="w-4 h-4 text-muted-foreground" />
              {t("fleetScore")}
              <InfoTooltip text={t("fleetScoreTooltip")} />
            </h2>
            {loading ? (
              <div className="h-20 animate-pulse bg-muted/30 rounded" />
            ) : benchmark ? (
              <>
                <div className="flex items-end gap-3 mb-4">
                  <ScoreRing score={benchmark.overallScore} label={t("scoreOverall")} size={64} />
                  <div className="text-xs text-muted-foreground">
                    <p>{t("industryAvg")} <span className="text-foreground font-semibold">{benchmark.industryAvgScore}</span></p>
                    <p className={`font-semibold mt-0.5 ${benchmark.overallScore >= benchmark.industryAvgScore ? "text-emerald-400" : "text-amber-400"}`}>
                      {benchmark.overallScore >= benchmark.industryAvgScore
                        ? t("aboveAvg", { pts: benchmark.overallScore - benchmark.industryAvgScore })
                        : t("belowAvg", { pts: benchmark.industryAvgScore - benchmark.overallScore })}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  <ScoreRing score={benchmark.fuelEfficiencyScore}  label={t("scoreFuelEff")} size={44} />
                  <ScoreRing score={benchmark.complianceScore}       label={t("scoreCompliance")} size={44} />
                  <ScoreRing score={benchmark.subsidyCaptureScore}   label={t("scoreSubsidy")} size={44} />
                  <ScoreRing score={benchmark.idleTimeScore}         label={t("scoreIdleTime")} size={44} />
                </div>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{t("noBenchmarkData")}</p>
            )}
          </div>

        </div>
      </div>

      {/* ── Section: Transactions ── */}
      <div className="section-header">
        <span className="section-header-title">{t("transactionFeed")}</span>
      </div>

      <div className="fleet-card">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-1">
            <InfoTooltip text={t("txFeedTooltip")} />
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <input
                type="text"
                placeholder={t("searchTransactions")}
                value={txSearch}
                onChange={(e) => setTxSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs bg-muted/40 border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary w-56"
              />
            </div>

            {/* Limit selector */}
            <div className="relative" ref={limitMenuRef}>
              <button
                onClick={() => setShowLimitMenu((v) => !v)}
                className="flex items-center gap-1 text-xs text-muted-foreground bg-muted/40 border border-border rounded-lg px-2.5 py-1.5 hover:text-foreground hover:bg-muted/60 transition-colors whitespace-nowrap"
              >
                {t("shownCount", { count: txns.length })}
                <ChevronDown className="w-3 h-3" />
              </button>
              {showLimitMenu && (
                <div className="absolute right-0 top-full mt-1 bg-card border border-border rounded-xl shadow-2xl z-20 min-w-[120px] py-1 overflow-hidden">
                  {[20, 50].map((n) => (
                    <button
                      key={n}
                      onClick={() => { setTxLimit(n); setCustomLimit(""); setShowLimitMenu(false); }}
                      className={`w-full text-left px-3 py-1.5 text-xs transition-colors ${
                        txLimit === n ? "text-primary bg-primary/10" : "text-foreground hover:bg-muted/40"
                      }`}
                    >
                      {n} {tCommon("records")}
                    </button>
                  ))}
                  <div className="border-t border-border mt-1 pt-1 px-3 pb-2">
                    <p className="text-[10px] text-muted-foreground mb-1.5 uppercase tracking-wide">{tCommon("custom")}</p>
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={500}
                        placeholder="e.g. 100"
                        value={customLimit}
                        onChange={(e) => setCustomLimit(e.target.value)}
                        className="w-16 px-2 py-1 text-xs bg-muted/40 border border-border rounded text-foreground focus:outline-none focus:border-primary"
                      />
                      <button
                        onClick={() => {
                          const n = parseInt(customLimit);
                          if (n > 0) { setTxLimit(n); setShowLimitMenu(false); }
                        }}
                        className="px-2 py-1 text-xs bg-primary text-primary-foreground rounded hover:bg-primary/90 transition-colors"
                      >
                        {tCommon("set")}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
        <DataTable
          columns={txCols}
          data={txns}
          loading={loading}
          rowKey={(r) => r.id}
          emptyMessage={t("noTransactionsFound")}
        />
      </div>

      {/* ── Section: Policy Engine ── */}
      <div className="section-header">
        <span className="section-header-title">{t("policyEngine")}</span>
      </div>
      <PolicySummary fleetCompanyId={null} />

      {/* ── Vehicle Drawer ── */}
      <VehicleDrawer
        vehicleId={selectedVehicleId}
        vehicles={vehicles}
        onClose={() => setSelectedVehicleId(null)}
      />

    </div>
  );
}

// ─── Policy Summary Widget ────────────────────────────────────────────────────

interface Policy {
  id: string;
  name: string;
  allowed_fuel_types: string;
  daily_limit_myr: string | null;
  daily_limit_liters: string | null;
  allowed_hours_start: string | null;
  allowed_hours_end: string | null;
  is_active: boolean;
}

function PolicySummary({ fleetCompanyId }: { fleetCompanyId: string | null }) {
  const t = useTranslations("fleetDashboard");
  const tCommon = useTranslations("common");
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/fleet/policies")
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (d) setPolicies(d.policies); })
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fleetCompanyId]);

  const policyCols: Column<Policy>[] = [
    {
      key: "name", header: t("policyName"),
      render: (row) => (
        <div className="flex items-center gap-2">
          <Shield className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
          <div>
            <p className="font-medium text-foreground text-sm">{row.name}</p>
            <p className="text-xs text-muted-foreground">
              {String(row.allowed_fuel_types).replace(/[{}]/g, "").replace(/,/g, ", ")}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "daily_limit_myr", header: t("dailySpendLimit"),
      render: (row) => (
        <span className="font-mono text-sm">
          {row.daily_limit_myr ? `${tCommon("currencyCode")} ${parseFloat(row.daily_limit_myr).toFixed(0)}` : tCommon("unlimited")}
        </span>
      ),
    },
    {
      key: "daily_limit_liters", header: t("dailyLiterLimit"),
      render: (row) => (
        <span className="font-mono text-sm">
          {row.daily_limit_liters ? `${parseFloat(row.daily_limit_liters).toFixed(0)}L` : tCommon("unlimited")}
        </span>
      ),
    },
    {
      key: "allowed_hours_start", header: t("allowedHours"),
      render: (row) => (
        <span className="text-sm text-muted-foreground">
          {row.allowed_hours_start && row.allowed_hours_end
            ? `${row.allowed_hours_start} – ${row.allowed_hours_end}`
            : t("allDay")}
        </span>
      ),
    },
    {
      key: "is_active", header: t("txColStatus"),
      render: (row) => (
        <StatusBadge
          status={row.is_active ? "active" : "suspended"}
          pulse={row.is_active}
        />
      ),
    },
  ];

  return (
    <div className="fleet-card">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-1">
          <InfoTooltip text={t("policyWidgetTooltip")} />
        </div>
        <span className="text-xs text-muted-foreground">{t("policiesCount", { count: policies.length })}</span>
      </div>
      <DataTable
        columns={policyCols}
        data={policies}
        loading={loading}
        rowKey={(r) => r.id}
        emptyMessage={t("noPolicies")}
      />
    </div>
  );
}

