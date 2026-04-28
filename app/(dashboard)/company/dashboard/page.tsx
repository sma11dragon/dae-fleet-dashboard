"use client";

import { useEffect, useState, useCallback } from "react";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import {
  Building2, Users, Wallet, BadgePercent,
  RefreshCw, MapPin, TrendingUp,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from "recharts";
import { KPICard }    from "@/components/shared/KPICard";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";

// HERE Maps is browser-only — dynamic import with ssr: false
const StationMap = dynamic(
  () => import("@/components/maps/StationMap").then((m) => m.StationMap),
  { ssr: false, loading: () => <div className="w-full h-full flex items-center justify-center text-muted-foreground text-sm">Loading map…</div> }
);

// ─── Types ─────────────────────────────────────────────────────────────────────

interface Metrics {
  totalFleets:   number;
  activeFleets:  number;
  activeDrivers: number;
  totalDrivers:  number;
  spendMtd:      number;
  spendChange:   number;
  subsidyMtd:    number;
}

interface Fleet {
  id: string;
  name: string;
  status: string;
  registration_no: string | null;
  credit_limit_myr: string;
  vehicle_count: string;
  active_drivers: string;
  spend_mtd: string;
  spend_last_month: string;
}

interface Station {
  id: string;
  name: string;
  address: string | null;
  lat: string | null;
  lng: string | null;
  is_active: boolean;
}

interface ChartPoint {
  month: string;
  spend: number;
  subsidy: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtMyr(n: number) {
  return `MYR ${n.toLocaleString("en-MY", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}


// ─── Component ─────────────────────────────────────────────────────────────────

export default function CompanyDashboardPage() {
  const t = useTranslations("companyDashboard");
  const tCommon = useTranslations("common");

  const [metrics,  setMetrics]  = useState<Metrics | null>(null);
  const [fleets,   setFleets]   = useState<Fleet[]>([]);
  const [stations, setStations] = useState<Station[]>([]);
  const [chart,    setChart]    = useState<ChartPoint[]>([]);
  const [loading,  setLoading]  = useState(true);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const [mRes, fRes, sRes, rRes] = await Promise.all([
      fetch("/api/company/metrics"),
      fetch("/api/company/fleets"),
      fetch("/api/company/stations"),
      fetch("/api/company/revenue"),
    ]);

    if (mRes.ok) setMetrics(await mRes.json());
    if (fRes.ok) { const d = await fRes.json(); setFleets(d.fleets); }
    if (sRes.ok) { const d = await sRes.json(); setStations(d.stations); }
    if (rRes.ok) { const d = await rRes.json(); setChart(d.chart); }
    setLoading(false);
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // ─── Fleet table columns ──────────────────────────────────────────────────

  const fleetCols: Column<Fleet>[] = [
    {
      key: "name", header: t("colFleetCompany"), sortable: true,
      render: (row) => (
        <div>
          <p className="font-medium text-foreground">{row.name}</p>
          <p className="text-xs text-muted-foreground">{row.registration_no ?? "—"}</p>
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
      key: "vehicle_count", header: t("colVehicles"), sortable: true,
      render: (row) => <span className="font-mono">{row.vehicle_count}</span>,
    },
    {
      key: "active_drivers", header: t("colActiveDrivers"), sortable: true,
      render: (row) => <span className="font-mono">{row.active_drivers}</span>,
    },
    {
      key: "spend_mtd", header: t("colSpend"), sortable: true,
      render: (row) => {
        const m = parseFloat(row.spend_mtd), l = parseFloat(row.spend_last_month);
        const trendStr = l === 0 ? "—" : (() => {
          const pct = Math.round(((m - l) / l) * 100);
          return t("vsLastMonth", { pct: `${pct > 0 ? "+" : ""}${pct}` });
        })();
        return (
          <div>
            <p className="font-mono font-medium">{fmtMyr(parseFloat(row.spend_mtd))}</p>
            <p className="text-xs text-muted-foreground">{trendStr}</p>
          </div>
        );
      },
    },
    {
      key: "credit_limit_myr", header: t("colCreditLimit"),
      render: (row) => (
        <span className="text-muted-foreground font-mono">
          {fmtMyr(parseFloat(row.credit_limit_myr))}
        </span>
      ),
    },
  ];

  // ─── Chart tooltip ───────────────────────────────────────────────────────

  const ChartTooltip = ({ active, payload, label }: {
    active?: boolean;
    payload?: Array<{ value: number; name: string; color: string }>;
    label?: string;
  }) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="bg-card border border-border rounded-lg p-3 text-xs shadow-lg">
        <p className="font-semibold text-foreground mb-1">{label}</p>
        {payload.map((p) => (
          <p key={p.name} style={{ color: p.color }}>
            {p.name}: {fmtMyr(p.value)}
          </p>
        ))}
      </div>
    );
  };

  const activeStations   = stations.filter((s) => s.is_active).length;
  const mappableStations = stations.filter((s) => s.lat && s.lng).length;

  return (
    <div className="space-y-8">

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{t("pageTitle")}</h1>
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
          label={t("kpiFleetsLabel")}
          value={metrics?.totalFleets ?? 0}
          changeLabel={t("kpiFleetsActive", { count: metrics?.activeFleets ?? 0 })}
          trend="neutral"
          icon={<Building2 className="w-4 h-4" />}
          tooltip={t("kpiFleetsTooltip")}
        />
        <KPICard
          loading={loading}
          label={t("kpiDrivers")}
          value={metrics?.activeDrivers ?? 0}
          changeLabel={t("kpiDriversTotal", { total: metrics?.totalDrivers ?? 0 })}
          trend="neutral"
          icon={<Users className="w-4 h-4" />}
          tooltip={t("kpiDriversTooltip")}
        />
        <KPICard
          loading={loading}
          label={t("kpiSpendLabel")}
          value={fmtMyr(metrics?.spendMtd ?? 0)}
          change={metrics?.spendChange}
          trend={
            (metrics?.spendChange ?? 0) > 0 ? "up" :
            (metrics?.spendChange ?? 0) < 0 ? "down" : "neutral"
          }
          icon={<Wallet className="w-4 h-4" />}
          tooltip={t("kpiSpendTooltip")}
        />
        <KPICard
          loading={loading}
          label={t("kpiSubsidyLabel")}
          value={fmtMyr(metrics?.subsidyMtd ?? 0)}
          changeLabel={t("kpiSubsidyChange")}
          trend="up"
          icon={<BadgePercent className="w-4 h-4" />}
          tooltip={t("kpiSubsidyTooltip")}
        />
      </div>

      {/* ── Bottom split: Fleet table + Map ── */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">

        {/* Fleet Companies table — 3 cols */}
        <div className="xl:col-span-3 fleet-card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Building2 className="w-4 h-4 text-muted-foreground" />
              {t("fleetTable")}
              <InfoTooltip text={t("fleetTableTooltip")} />
            </h2>
            <span className="text-xs text-muted-foreground">{t("fleetCount", { count: fleets.length })}</span>
          </div>
          <DataTable
            columns={fleetCols}
            data={fleets}
            loading={loading}
            rowKey={(r) => r.id}
            emptyMessage={t("noFleets")}
          />
        </div>

        {/* Station Map — 2 cols */}
        <div className="xl:col-span-2 fleet-card flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <MapPin className="w-4 h-4 text-muted-foreground" />
              {t("stationNetworkTitle")}
              <InfoTooltip text={t("stationMapTooltip")} />
            </h2>
            <span className="text-xs text-muted-foreground">
              {t("stationStats", { active: activeStations, mappable: mappableStations })}
            </span>
          </div>
          <div className="flex-1 min-h-[320px] rounded-lg overflow-hidden border border-border bg-muted/10">
            {!loading ? (
              <StationMap stations={stations} />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-muted-foreground text-sm">{t("loading")}</div>
            )}
          </div>

          {/* Station list (compact) */}
          {!loading && stations.length > 0 && (
            <div className="mt-3 space-y-1 max-h-40 overflow-y-auto">
              {stations.map((s) => (
                <div key={s.id} className="flex items-center justify-between text-xs px-1">
                  <span className="flex items-center gap-1.5 text-foreground">
                    <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${s.is_active ? "bg-emerald-400" : "bg-zinc-500"}`} />
                    {s.name}
                  </span>
                  <span className="text-muted-foreground truncate max-w-[120px]">{s.address ?? "—"}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Revenue / Rebate Chart ── */}
      <div className="fleet-card">
        <h2 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-6">
          <TrendingUp className="w-4 h-4 text-muted-foreground" />
          {t("chartTitle")}
          <InfoTooltip text={t("chartTooltip")} />
        </h2>
        {loading ? (
          <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">{t("loading")}</div>
        ) : chart.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-muted-foreground text-sm">{t("chartNoData")}</div>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={chart} margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                axisLine={false}
                tickLine={false}
                width={48}
              />
              <Tooltip content={<ChartTooltip />} />
              <Legend
                iconType="square"
                iconSize={10}
                wrapperStyle={{ fontSize: 12, color: "hsl(var(--muted-foreground))" }}
              />
              <Bar dataKey="spend"   name={t("barSpend")}   fill="#3B82F6" radius={[3, 3, 0, 0]} />
              <Bar dataKey="subsidy" name={t("barSubsidy")} fill="#10B981" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

    </div>
  );
}
