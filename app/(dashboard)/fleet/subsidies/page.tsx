"use client";

import { useState, useEffect, useCallback } from "react";
import {
  BadgePercent, AlertTriangle, Download, ChevronLeft, ChevronRight,
  CheckCircle2, Clock, XCircle, ShieldCheck, RefreshCw, TrendingUp,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer,
} from "recharts";
import { useTranslations } from "next-intl";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { InfoTooltip } from "@/components/shared/InfoTooltip";

// ─── Types ────────────────────────────────────────────────────────────────────

interface SubsidySummary {
  claimedMtd:     number;
  claimedCount:   number;
  pendingAmount:  number;
  pendingCount:   number;
  eligibleMtd:    number;
  remainingMtd:   number;
  utilizationPct: number;
  complianceScore: number;
  atRiskCount:    number;
  atRiskAmount:   number;
  trend: { month: string; claimedAmt: number; eligibleAmt: number }[];
}

type ClaimStatus = "pending" | "claimed" | "rejected" | "eligible";

interface Claim {
  id: string;
  status: ClaimStatus;
  fuel_type: string;
  liters_claimed: string;
  subsidy_rate_myr: string;
  amount_myr: string;
  kpdn_ref: string | null;
  submitted_at: string | null;
  approved_at: string | null;
  rejected_reason: string | null;
  created_at: string;
  vehicle_plate: string;
  driver_name: string;
  driver_ic: string;
  receipt_no: string | null;
  station_name: string | null;
  fueled_at: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtMYR(val: string | number) {
  return parseFloat(String(val)).toLocaleString("en-MY", {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("en-MY", {
    day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function fmtMonthLabel(ym: string) {
  const [year, month] = ym.split("-");
  return new Date(parseInt(year), parseInt(month) - 1).toLocaleDateString("en-MY", { month: "short", year: "2-digit" });
}

const STATUS_CONFIG: Record<string, { label: string; className: string; icon: React.ReactNode }> = {
  claimed:  { label: "Claimed",  className: "text-emerald-400 bg-emerald-400/10", icon: <CheckCircle2 className="w-3 h-3" /> },
  pending:  { label: "Pending",  className: "text-amber-400  bg-amber-400/10",   icon: <Clock        className="w-3 h-3" /> },
  rejected: { label: "Rejected", className: "text-red-400    bg-red-400/10",     icon: <XCircle      className="w-3 h-3" /> },
  eligible: { label: "Eligible", className: "text-[var(--dae-blue-400)] bg-[rgba(76,132,255,0.10)]",    icon: <BadgePercent className="w-3 h-3" /> },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? { label: status, className: "text-muted-foreground bg-muted/20", icon: null };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium ${cfg.className}`}>
      {cfg.icon}{cfg.label}
    </span>
  );
}

function ComplianceRing({ score }: { score: number }) {
  const r = 36;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  const color = score >= 75 ? "#34D399" : score >= 50 ? "#FBBF24" : "#F87171";

  return (
    <svg width="96" height="96" viewBox="0 0 96 96" className="shrink-0">
      <circle cx="48" cy="48" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="8" />
      <circle
        cx="48" cy="48" r={r} fill="none"
        stroke={color} strokeWidth="8"
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        transform="rotate(-90 48 48)"
        style={{ transition: "stroke-dasharray 0.6s ease" }}
      />
      <text x="48" y="48" dominantBaseline="middle" textAnchor="middle" fill={color} fontSize="18" fontWeight="700">
        {score}
      </text>
      <text x="48" y="62" dominantBaseline="middle" textAnchor="middle" fill="#6B7280" fontSize="10">
        /100
      </text>
    </svg>
  );
}

const PAGE_SIZE = 20;

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function SubsidiesPage() {
  const t = useTranslations("subsidies");
  const tCommon = useTranslations("common");
  const [summary,        setSummary]        = useState<SubsidySummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);

  const [claims,        setClaims]        = useState<Claim[]>([]);
  const [total,         setTotal]         = useState(0);
  const [claimsLoading, setClaimsLoading] = useState(true);
  const [page,          setPage]          = useState(0);

  // Filters
  const [statusFilter,    setStatusFilter]    = useState("");
  const [fuelFilter,      setFuelFilter]      = useState("");
  const [startDate,       setStartDate]       = useState("");
  const [endDate,         setEndDate]         = useState("");
  const [search,          setSearch]          = useState("");
  const [searchInput,     setSearchInput]     = useState("");

  // Export state
  const [exporting, setExporting] = useState(false);

  // ── Loaders ────────────────────────────────────────────────────────────────

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    const res = await fetch("/api/fleet/subsidies");
    if (res.ok) setSummary(await res.json());
    setSummaryLoading(false);
  }, []);

  const loadClaims = useCallback(async (
    pg: number, st: string, ft: string, sd: string, ed: string, q: string
  ) => {
    setClaimsLoading(true);
    const p = new URLSearchParams();
    if (st) p.set("status",    st);
    if (ft) p.set("fuelType",  ft);
    if (sd) p.set("startDate", sd);
    if (ed) p.set("endDate",   ed);
    if (q)  p.set("search",    q);
    p.set("limit",  String(PAGE_SIZE));
    p.set("offset", String(pg * PAGE_SIZE));
    const res = await fetch(`/api/fleet/subsidies/claims?${p}`);
    if (res.ok) {
      const d = await res.json() as { claims: Claim[]; total: number };
      setClaims(d.claims);
      setTotal(d.total);
    }
    setClaimsLoading(false);
  }, []);

  useEffect(() => { loadSummary(); }, [loadSummary]);

  useEffect(() => {
    setPage(0);
    loadClaims(0, statusFilter, fuelFilter, startDate, endDate, search);
  }, [statusFilter, fuelFilter, startDate, endDate, search, loadClaims]);

  // ── Export ─────────────────────────────────────────────────────────────────

  async function handleExport() {
    setExporting(true);
    const p = new URLSearchParams();
    if (statusFilter) p.set("status",    statusFilter);
    if (startDate)    p.set("startDate", startDate);
    if (endDate)      p.set("endDate",   endDate);
    const res = await fetch(`/api/fleet/subsidies/export?${p}`);
    if (res.ok) {
      const blob = await res.blob();
      const cd   = res.headers.get("Content-Disposition") ?? "";
      const match = cd.match(/filename="([^"]+)"/);
      const name  = match?.[1] ?? "kpdn_export.csv";
      const url = URL.createObjectURL(blob);
      const a   = document.createElement("a");
      a.href = url; a.download = name; a.click();
      URL.revokeObjectURL(url);
    }
    setExporting(false);
  }

  // ── Derived ────────────────────────────────────────────────────────────────

  const totalPages = Math.ceil(total / PAGE_SIZE);
  const score      = summary?.complianceScore ?? 0;
  const scoreLabel = score >= 75 ? t("good") : score >= 50 ? t("fair") : t("needsAttention");
  const scoreColor = score >= 75 ? "text-emerald-400" : score >= 50 ? "text-amber-400" : "text-red-400";

  // ── Table columns ──────────────────────────────────────────────────────────

  const columns: Column<Claim>[] = [
    {
      key: "fueled_at", header: t("colDate"),
      render: (r) => <span className="font-mono text-xs whitespace-nowrap">{fmtDate(r.fueled_at)}</span>,
    },
    {
      key: "vehicle_plate", header: t("colVehicle"),
      render: (r) => <span className="font-mono font-semibold text-sm text-foreground">{r.vehicle_plate}</span>,
    },
    {
      key: "driver_name", header: t("colDriver"),
      render: (r) => (
        <div>
          <p className="text-sm text-foreground">{r.driver_name}</p>
          <p className="text-xs text-muted-foreground font-mono">{r.driver_ic}</p>
        </div>
      ),
    },
    {
      key: "fuel_type", header: t("colFuel"),
      render: (r) => (
        <span className="text-xs font-medium px-2 py-0.5 rounded bg-muted/40 text-muted-foreground">
          {r.fuel_type}
        </span>
      ),
    },
    {
      key: "liters_claimed", header: t("colLitres"),
      render: (r) => <span className="font-mono text-sm">{parseFloat(r.liters_claimed).toFixed(2)} L</span>,
    },
    {
      key: "amount_myr", header: t("colSubsidyMyr"),
      render: (r) => (
        <span className="font-mono font-semibold text-emerald-400">
          {fmtMYR(r.amount_myr)}
        </span>
      ),
    },
    {
      key: "status", header: t("colStatus"),
      render: (r) => (
        <div className="space-y-1">
          <StatusBadge status={r.status} />
          {r.rejected_reason && (
            <p className="text-xs text-red-400/80 max-w-[160px] truncate" title={r.rejected_reason}>
              {r.rejected_reason}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "kpdn_ref", header: t("colKpdnRef"),
      render: (r) => (
        <span className="font-mono text-xs text-muted-foreground">
          {r.kpdn_ref ?? <span className="text-muted-foreground/50 italic">—</span>}
        </span>
      ),
    },
    {
      key: "station_name", header: t("colStation"),
      render: (r) => (
        <span className="text-xs text-muted-foreground">{r.station_name ?? "—"}</span>
      ),
    },
  ];

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{t("pageTitle")}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {t("pageSubtitle")}
          </p>
        </div>
        <button
          onClick={handleExport}
          disabled={exporting}
          className="flex items-center gap-2 bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 px-4 py-2 rounded-lg font-medium text-sm transition-colors"
        >
          {exporting
            ? <RefreshCw className="w-4 h-4 animate-spin" />
            : <Download  className="w-4 h-4" />}
          {t("exportKpdnCsv")}
        </button>
      </div>

      {/* ── At-risk alert ── */}
      {!summaryLoading && (summary?.atRiskCount ?? 0) > 0 && (
        <div className="flex items-start gap-3 p-4 rounded-xl border border-amber-500/30 bg-amber-500/10">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-amber-300">{t("atRiskTitle")}</p>
            <p className="text-sm text-amber-400/80 mt-0.5">
              {t("atRiskBody", { count: summary!.atRiskCount, amount: fmtMYR(summary!.atRiskAmount) })}
            </p>
          </div>
        </div>
      )}

      {/* ── KPI row ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="fleet-card">
          <div className="flex items-center gap-2 mb-2">
            <BadgePercent className="w-4 h-4 text-primary" />
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("entitlementMtd")}</p>
            <InfoTooltip text={t("entitlementTooltip")} />
          </div>
          <p className="text-2xl font-bold font-mono text-foreground">
            {summaryLoading ? "—" : `MYR ${fmtMYR(summary!.eligibleMtd)}`}
          </p>
          <p className="text-xs text-muted-foreground mt-1.5">
            {summaryLoading ? "" : t("utilisedPct", { pct: summary!.utilizationPct })}
          </p>
        </div>

        <div className="fleet-card">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("claimedMtd")}</p>
            <InfoTooltip text={t("claimedMtdTooltip")} />
          </div>
          <p className="text-2xl font-bold font-mono text-emerald-400">
            {summaryLoading ? "—" : `MYR ${fmtMYR(summary!.claimedMtd)}`}
          </p>
          <p className="text-xs text-muted-foreground mt-1.5">
            {summaryLoading ? "" : t("claimsCountLabel", { count: summary!.claimedCount })}
          </p>
        </div>

        <div className="fleet-card">
          <div className="flex items-center gap-2 mb-2">
            <Clock className="w-4 h-4 text-amber-400" />
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("pending")}</p>
            <InfoTooltip text={t("pendingTooltip")} />
          </div>
          <p className="text-2xl font-bold font-mono text-amber-400">
            {summaryLoading ? "—" : `MYR ${fmtMYR(summary!.pendingAmount)}`}
          </p>
          <p className="text-xs text-muted-foreground mt-1.5">
            {summaryLoading ? "" : t("claimsAwaitingApproval", { count: summary!.pendingCount })}
          </p>
        </div>

        <div className="fleet-card">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-4 h-4 text-[var(--dae-blue-400)]" />
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{t("remaining")}</p>
            <InfoTooltip text={t("remainingTooltip")} />
          </div>
          <p className="text-2xl font-bold font-mono text-[var(--dae-blue-400)]">
            {summaryLoading ? "—" : `MYR ${fmtMYR(summary!.remainingMtd)}`}
          </p>
          <p className="text-xs text-muted-foreground mt-1.5">{t("unclaimedMonth")}</p>
        </div>
      </div>

      {/* ── Compliance + Trend row ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Compliance score */}
        <div className="fleet-card flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary" />
            <h2 className="font-semibold text-foreground">{t("complianceScoreTitle")}</h2>
            <InfoTooltip text={t("complianceScoreTooltip")} />
          </div>

          <div className="flex items-center gap-6">
            {summaryLoading
              ? <div className="w-24 h-24 rounded-full bg-muted/20 animate-pulse" />
              : <ComplianceRing score={score} />
            }
            <div className="space-y-3">
              <div>
                <p className={`text-xl font-bold ${scoreColor}`}>{scoreLabel}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{t("overallReadiness")}</p>
              </div>
              <div className="space-y-1.5 text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-primary" />
                  {t("captureRateWeight")}
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-primary" />
                  {t("noRejectionsWeight")}
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-primary" />
                  {t("docCompletenessWeight")}
                </div>
              </div>
            </div>
          </div>

          {/* Score bar */}
          <div>
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
              <span>{t("scoreLabel")}</span>
              <span className={scoreColor}>{score}/100</span>
            </div>
            <div className="w-full h-2 bg-muted/30 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: summaryLoading ? "0%" : `${score}%`,
                  background: score >= 75 ? "#34D399" : score >= 50 ? "#FBBF24" : "#F87171",
                }}
              />
            </div>
            <div className="flex justify-between text-xs text-muted-foreground mt-1">
              <span>0</span>
              <span className="text-amber-400">{t("scoreFair")}</span>
              <span className="text-emerald-400">{t("scoreGood")}</span>
              <span>100</span>
            </div>
          </div>
        </div>

        {/* 6-month trend chart */}
        <div className="fleet-card lg:col-span-2">
          <div className="flex items-center gap-2 mb-4">
            <h2 className="font-semibold text-foreground">{t("sixMonthTrend")}</h2>
            <InfoTooltip text={t("trendTooltip")} />
          </div>
          {!summaryLoading && (summary?.trend ?? []).length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart
                data={(summary?.trend ?? []).map((r) => ({
                  ...r,
                  label: fmtMonthLabel(r.month),
                }))}
                margin={{ top: 4, right: 8, bottom: 4, left: 0 }}
                barCategoryGap="30%"
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="label" tick={{ fill: "#9CA3AF", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: "#9CA3AF", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => v === 0 ? "0" : `${(v / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  contentStyle={{ backgroundColor: "#1E2A3B", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "8px", fontSize: "12px" }}
                  formatter={(v, name) => [`MYR ${fmtMYR(Number(v ?? 0))}`, name === "eligibleAmt" ? t("legendEligible") : t("legendClaimed")]}
                  labelStyle={{ color: "#9CA3AF" }}
                />
                <Legend
                  formatter={(value: string) => value === "eligibleAmt" ? t("legendEligible") : t("legendClaimed")}
                  wrapperStyle={{ fontSize: "12px", color: "#9CA3AF" }}
                />
                <Bar dataKey="eligibleAmt" fill="#3B82F6" fillOpacity={0.4} radius={[3, 3, 0, 0]} name="eligibleAmt" />
                <Bar dataKey="claimedAmt"  fill="#34D399" fillOpacity={0.85} radius={[3, 3, 0, 0]} name="claimedAmt" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">
              {summaryLoading ? tCommon("loading") : t("noTrendData")}
            </div>
          )}
        </div>
      </div>

      {/* ── Claims table ── */}
      <div className="fleet-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-foreground">{t("claimsSection")}</h2>
            <InfoTooltip text={t("claimsTooltip")} />
            <span className="text-xs text-muted-foreground">{t("recordsCount", { total })}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {/* Search */}
            <input
              type="text"
              placeholder={t("searchPlaceholder")}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") setSearch(searchInput); }}
              onBlur={() => setSearch(searchInput)}
              className="text-sm bg-muted/40 border border-border rounded-lg px-3 py-1.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary w-48"
            />
            {/* Status filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-sm bg-muted/40 border border-border rounded-lg px-3 py-1.5 text-foreground focus:outline-none focus:border-primary"
            >
              <option value="">{t("allStatuses")}</option>
              <option value="pending">{t("pending")}</option>
              <option value="claimed">{t("claimed")}</option>
              <option value="rejected">{t("rejected")}</option>
            </select>
            {/* Fuel type filter */}
            <select
              value={fuelFilter}
              onChange={(e) => setFuelFilter(e.target.value)}
              className="text-sm bg-muted/40 border border-border rounded-lg px-3 py-1.5 text-foreground focus:outline-none focus:border-primary"
            >
              <option value="">{t("allFuels")}</option>
              <option value="RON95">RON95</option>
              <option value="RON97">RON97</option>
              <option value="DIESEL">Diesel</option>
              <option value="DIESEL_B10">Diesel B10</option>
            </select>
            {/* Date range */}
            <input
              type="date" value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="text-sm bg-muted/40 border border-border rounded-lg px-3 py-1.5 text-foreground focus:outline-none focus:border-primary"
            />
            <input
              type="date" value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="text-sm bg-muted/40 border border-border rounded-lg px-3 py-1.5 text-foreground focus:outline-none focus:border-primary"
            />
            {(statusFilter || fuelFilter || startDate || endDate || search) && (
              <button
                onClick={() => {
                  setStatusFilter(""); setFuelFilter("");
                  setStartDate(""); setEndDate("");
                  setSearch(""); setSearchInput("");
                }}
                className="text-xs text-muted-foreground hover:text-foreground underline-offset-2 hover:underline"
              >
                {tCommon("clearAll")}
              </button>
            )}
          </div>
        </div>

        <DataTable
          columns={columns}
          data={claims}
          loading={claimsLoading}
          rowKey={(r) => r.id}
          emptyMessage={t("noClaimsMatch")}
        />

        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4 pt-4 border-t border-border">
            <p className="text-sm text-muted-foreground">
              {t("showingRange", { from: page * PAGE_SIZE + 1, to: Math.min((page + 1) * PAGE_SIZE, total), total })}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  const p = page - 1; setPage(p);
                  loadClaims(p, statusFilter, fuelFilter, startDate, endDate, search);
                }}
                disabled={page === 0 || claimsLoading}
                className="p-1.5 rounded hover:bg-accent/40 text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm font-medium text-foreground">{page + 1} / {totalPages}</span>
              <button
                onClick={() => {
                  const p = page + 1; setPage(p);
                  loadClaims(p, statusFilter, fuelFilter, startDate, endDate, search);
                }}
                disabled={page >= totalPages - 1 || claimsLoading}
                className="p-1.5 rounded hover:bg-accent/40 text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Gov API sync log teaser ── */}
      <div className="fleet-card border-dashed opacity-60">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 text-primary" />
          </div>
          <div>
            <p className="font-medium text-sm text-foreground">{t("govApiSyncLog")}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{t("govApiDesc")}</p>
          </div>
          <span className="ml-auto text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary whitespace-nowrap">
            {t("enterprise")}
          </span>
        </div>
      </div>

    </div>
  );
}
