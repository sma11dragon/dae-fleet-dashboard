"use client";

import { useEffect, useState, useCallback } from "react";
import { useTranslations } from "next-intl";
import {
  Building2, Users, ReceiptText, TrendingUp,
  RefreshCw, Server, Globe, Database, Cpu, Wifi,
} from "lucide-react";
import { BrandingEditor } from "@/components/layout/BrandingEditor";
import { KPICard } from "@/components/shared/KPICard";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Metrics {
  totalCompanies: number;
  activeCompanies: number;
  pendingCompanies: number;
  suspendedCompanies: number;
  activeFleets: number;
  totalFleets: number;
  txToday: number;
  txTodayMyr: number;
  revenueThisMonth: number;
  revenueChange: number;
}

interface Company {
  id: string;
  name: string;
  type: string;
  status: string;
  registration_no: string | null;
  email: string | null;
  fleet_count: string;
  user_count: string;
  created_at: string;
}

interface User {
  id: string;
  full_name: string;
  email: string;
  role: string;
  is_active: boolean;
  company_name: string | null;
  fleet_name: string | null;
  last_login_at: string | null;
  created_at: string;
}

type DataSourceStatus = "online" | "degraded" | "offline";

interface DataSource {
  name: string;
  icon: React.ReactNode;
  status: DataSourceStatus;
  latencyMs: number | null;
  note: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmtMyr(n: number, currency = "MYR") {
  return `${currency} ${n.toLocaleString("en-MY", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-MY", { day: "2-digit", month: "short", year: "numeric" });
}

function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-MY", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
  });
}

const statusSourceColor: Record<DataSourceStatus, string> = {
  online:   "text-emerald-400",
  degraded: "text-amber-400",
  offline:  "text-red-400",
};

const statusDotColor: Record<DataSourceStatus, string> = {
  online:   "bg-emerald-400 animate-pulse",
  degraded: "bg-amber-400",
  offline:  "bg-red-400",
};

// ─── Component ───────────────────────────────────────────────────────────────

export default function SuperDashboardPage() {
  const t = useTranslations("superDashboard");
  const tCommon = useTranslations("common");

  const [metrics, setMetrics]     = useState<Metrics | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [users, setUsers]         = useState<User[]>([]);
  const [loading, setLoading]     = useState(true);
  const [actionId, setActionId]   = useState<string | null>(null);

  const dataSources: DataSource[] = [
    { name: "Edge / IoT Gateway", icon: <Cpu className="w-4 h-4" />,    status: "online",   latencyMs: 18,   note: "Last ping 2s ago" },
    { name: "Driver App API",     icon: <Wifi className="w-4 h-4" />,   status: "online",   latencyMs: 34,   note: "142 active sessions" },
    { name: "SAP S/4HANA",        icon: <Server className="w-4 h-4" />, status: "degraded", latencyMs: 1240, note: "High latency" },
    { name: "Gov API (KPDN)",     icon: <Globe className="w-4 h-4" />,  status: "online",   latencyMs: 210,  note: "Last sync 4 min ago" },
    { name: "PostgreSQL",         icon: <Database className="w-4 h-4" />, status: "online", latencyMs: 2,    note: "Pool: 4/20" },
  ];

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const [mRes, cRes, uRes] = await Promise.all([
      fetch("/api/super/metrics"),
      fetch("/api/super/companies"),
      fetch("/api/super/users"),
    ]);

    if (mRes.ok) setMetrics(await mRes.json());
    if (cRes.ok) { const d = await cRes.json(); setCompanies(d.companies); }
    if (uRes.ok) { const d = await uRes.json(); setUsers(d.users); }
    setLoading(false);
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  async function handleCompanyAction(company: Company, action: "activate" | "suspend") {
    setActionId(company.id);
    await fetch("/api/super/companies", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: company.id, action }),
    });
    await fetchAll();
    setActionId(null);
  }

  // ─── System health items ──────────────────────────────────────────────────

  const systemHealthItems = [
    { labelKey: "sysApiUptime",   value: "99.97%", color: "text-emerald-400", tooltipKey: "sysApiUptimeTooltip"   },
    { labelKey: "sysAvgResponse", value: "38ms",   color: "text-emerald-400", tooltipKey: "sysAvgResponseTooltip" },
    { labelKey: "sysErrorRate",   value: "0.03%",  color: "text-emerald-400", tooltipKey: "sysErrorRateTooltip"   },
    { labelKey: "sysQueueDepth",  value: "12",     color: "text-emerald-400", tooltipKey: "sysQueueDepthTooltip"  },
  ] as const;

  // ─── Company table columns ────────────────────────────────────────────────

  const companyCols: Column<Company>[] = [
    {
      key: "name", header: t("colCompany"), sortable: true,
      render: (row) => (
        <div>
          <p className="font-medium text-foreground">{row.name}</p>
          <p className="text-xs text-muted-foreground capitalize">{row.type.replace("_", " ")}</p>
        </div>
      ),
    },
    {
      key: "status", header: t("colStatus"),
      render: (row) => (
        <StatusBadge
          status={row.status as "active" | "suspended" | "pending"}
          pulse={row.status === "active"}
        />
      ),
    },
    {
      key: "fleet_count", header: t("colFleets"), sortable: true,
      render: (row) => <span className="font-mono">{row.fleet_count}</span>,
    },
    {
      key: "user_count", header: t("colUsers"), sortable: true,
      render: (row) => <span className="font-mono">{row.user_count}</span>,
    },
    {
      key: "email", header: t("colEmail"),
      render: (row) => <span className="text-muted-foreground">{row.email ?? "—"}</span>,
    },
    {
      key: "created_at", header: t("colJoined"), sortable: true,
      render: (row) => <span className="text-muted-foreground text-xs">{fmtDate(row.created_at)}</span>,
    },
    {
      key: "actions", header: t("colActions"),
      render: (row) => {
        const busy = actionId === row.id;
        return row.status === "suspended" ? (
          <button
            disabled={busy}
            onClick={(e) => { e.stopPropagation(); handleCompanyAction(row, "activate"); }}
            className="text-xs px-3 py-1 rounded border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10 disabled:opacity-40 transition-colors"
          >
            {busy ? "…" : t("activate")}
          </button>
        ) : (
          <button
            disabled={busy}
            onClick={(e) => { e.stopPropagation(); handleCompanyAction(row, "suspend"); }}
            className="text-xs px-3 py-1 rounded border border-red-500/40 text-red-400 hover:bg-red-500/10 disabled:opacity-40 transition-colors"
          >
            {busy ? "…" : t("suspend")}
          </button>
        );
      },
    },
  ];

  // ─── User table columns ───────────────────────────────────────────────────

  const rolePill: Record<string, string> = {
    SUPER_ADMIN:   "bg-violet-500/15 text-violet-300 border-violet-500/20",
    COMPANY_ADMIN: "bg-[rgba(76,132,255,0.12)] text-[var(--dae-blue-200)] border-[rgba(76,132,255,0.22)]",
    FLEET_ADMIN:   "bg-cyan-500/15 text-cyan-300 border-cyan-500/20",
    FLEET_MANAGER: "bg-teal-500/15 text-teal-300 border-teal-500/20",
    DRIVER:        "bg-zinc-500/15 text-zinc-300 border-zinc-500/20",
  };

  const userCols: Column<User>[] = [
    {
      key: "full_name", header: t("colUser"), sortable: true,
      render: (row) => (
        <div>
          <p className="font-medium text-foreground">{row.full_name}</p>
          <p className="text-xs text-muted-foreground">{row.email}</p>
        </div>
      ),
    },
    {
      key: "role", header: t("colRole"),
      render: (row) => (
        <span className={`inline-block px-2 py-0.5 rounded-full border text-xs font-medium ${rolePill[row.role] ?? ""}`}>
          {row.role.replace(/_/g, " ")}
        </span>
      ),
    },
    {
      key: "company_name", header: t("colOrganisation"),
      render: (row) => (
        <span className="text-muted-foreground">{row.company_name ?? row.fleet_name ?? "—"}</span>
      ),
    },
    {
      key: "is_active", header: t("colStatus"),
      render: (row) => (
        <StatusBadge status={row.is_active ? "active" : "offline"} pulse={row.is_active} />
      ),
    },
    {
      key: "last_login_at", header: t("colLastLogin"), sortable: true,
      render: (row) => (
        <span className="text-muted-foreground text-xs">
          {row.last_login_at ? fmtDateTime(row.last_login_at) : t("never")}
        </span>
      ),
    },
    {
      key: "created_at", header: t("colJoined"), sortable: true,
      render: (row) => <span className="text-muted-foreground text-xs">{fmtDate(row.created_at)}</span>,
    },
  ];

  return (
    <div className="space-y-8">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{t("title")}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{t("subtitle")}</p>
        </div>
        <button
          onClick={fetchAll}
          className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground border border-border rounded-lg px-3 py-1.5 hover:bg-accent/30 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          {tCommon("refresh")}
        </button>
      </div>

      {/* ── KPI Row ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          loading={loading}
          label={t("kpiTotalCompanies")}
          value={metrics?.totalCompanies ?? 0}
          changeLabel={t("kpiCompaniesChange", {
            active: metrics?.activeCompanies ?? 0,
            suspended: metrics?.suspendedCompanies ?? 0,
          })}
          trend="neutral"
          icon={<Building2 className="w-4 h-4" />}
          tooltip={t("kpiCompaniesTooltip")}
        />
        <KPICard
          loading={loading}
          label={t("kpiActiveFleets")}
          value={metrics?.activeFleets ?? 0}
          changeLabel={t("kpiActiveFleetsTotal", { total: metrics?.totalFleets ?? 0 })}
          trend="neutral"
          icon={<TrendingUp className="w-4 h-4" />}
          tooltip={t("kpiActiveFleetsTooltip")}
        />
        <KPICard
          loading={loading}
          label={t("kpiTxToday")}
          value={metrics?.txToday ?? 0}
          changeLabel={fmtMyr(metrics?.txTodayMyr ?? 0, tCommon("currencyCode"))}
          trend="up"
          icon={<ReceiptText className="w-4 h-4" />}
          tooltip={t("kpiTxTodayTooltip")}
        />
        <KPICard
          loading={loading}
          label={t("kpiRevenueLabel")}
          value={fmtMyr(metrics?.revenueThisMonth ?? 0, tCommon("currencyCode"))}
          change={metrics?.revenueChange}
          trend={
            (metrics?.revenueChange ?? 0) > 0 ? "up" :
            (metrics?.revenueChange ?? 0) < 0 ? "down" : "neutral"
          }
          icon={<TrendingUp className="w-4 h-4" />}
          tooltip={t("kpiRevenueTooltip")}
        />
      </div>

      {/* ── Data Sources Status Bar ── */}
      <div className="fleet-card">
        <h2 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
          <Server className="w-4 h-4 text-muted-foreground" />
          {t("dataSourcesTitle")}
          <InfoTooltip text={t("dataSourcesTooltip")} />
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {dataSources.map((src) => (
            <div key={src.name} className="flex flex-col gap-1.5 p-3 rounded-lg border border-border bg-muted/10">
              <div className="flex items-center justify-between">
                <span className={`flex items-center gap-1.5 text-xs font-medium ${statusSourceColor[src.status]}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${statusDotColor[src.status]}`} />
                  {t(src.status).toUpperCase()}
                </span>
                <span className="text-muted-foreground">{src.icon}</span>
              </div>
              <p className="text-xs font-medium text-foreground leading-tight">{src.name}</p>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{src.note}</span>
                {src.latencyMs !== null && <span className="font-mono">{src.latencyMs}ms</span>}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── System Health ── */}
      <div className="fleet-card">
        <h2 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
          <Cpu className="w-4 h-4 text-muted-foreground" />
          {t("systemHealthTitle")}
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {systemHealthItems.map((item) => (
            <div key={item.labelKey} className="p-3 rounded-lg bg-muted/10 border border-border">
              <div className="flex items-center gap-1 mb-1">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">{t(item.labelKey)}</p>
                <InfoTooltip text={t(item.tooltipKey)} />
              </div>
              <p className={`text-xl font-bold font-mono ${item.color}`}>{item.value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Companies Table ── */}
      <div className="fleet-card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Building2 className="w-4 h-4 text-muted-foreground" />
            {t("companiesTable")}
          </h2>
          <span className="text-xs text-muted-foreground">{t("companyCount", { count: companies.length })}</span>
        </div>
        <DataTable
          columns={companyCols}
          data={companies}
          loading={loading}
          rowKey={(r) => r.id}
          emptyMessage={t("noCompanies")}
        />
      </div>

      {/* ── User Management Table ── */}
      <div className="fleet-card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Users className="w-4 h-4 text-muted-foreground" />
            {t("usersManagement")}
          </h2>
          <span className="text-xs text-muted-foreground">{t("userCount", { count: users.length })}</span>
        </div>
        <DataTable
          columns={userCols}
          data={users}
          loading={loading}
          rowKey={(r) => r.id}
          emptyMessage={t("noUsers")}
        />
      </div>

      {/* ── White-label Branding ── */}
      <div className="fleet-card">
        <BrandingEditor />
      </div>

    </div>
  );
}
