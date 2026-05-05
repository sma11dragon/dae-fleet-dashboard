"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Search, Download, ChevronLeft, ChevronRight, Filter } from "lucide-react";
import { useTranslations, useLocale } from "next-intl";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { InfoTooltip } from "@/components/shared/InfoTooltip";

const FUEL_TYPES = ["", "RON95", "RON97", "DIESEL", "DIESEL_B10", "EV"] as const;
const STATUSES   = ["", "approved", "pending", "declined", "flagged"] as const;
const PAGE_SIZE  = 50;

interface Transaction {
  id: string; fueled_at: string; plate: string | null; driver_name: string | null;
  station_name: string | null; fuel_type: string; liters: string; unit_price_myr: string;
  total_myr: string; payment_method: string; status: string; subsidy_eligible: boolean;
  odometer_km: string | null; is_anomaly: boolean; anomaly_reason: string | null;
  receipt_no: string | null;
}

interface Filters {
  search: string; startDate: string; endDate: string; fuelType: string; status: string;
}

const ANOMALY_PREFIXES_ZH: [string, string][] = [
  ["Off-hours fueling", "非工时加油"],
  ["Daily liter limit exceeded", "日加油量超限"],
  ["Daily limit breached", "日限量违规"],
  ["Daily limit exceeded", "日限量超限"],
  ["Disallowed fuel type", "违规燃料类型"],
  ["Geofence breach", "地理围栏违规"],
  ["Suspected fuel irregularity", "疑似加油异常"],
];

function translateAnomalyReason(reason: string, locale: string): string {
  if (locale !== "zh") return reason;
  for (const [en, zh] of ANOMALY_PREFIXES_ZH) {
    if (reason.startsWith(en)) return zh + reason.slice(en.length);
  }
  return reason;
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("en-MY", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function buildQueryString(f: Filters, limit: number, offset: number) {
  const p = new URLSearchParams();
  if (f.search)    p.set("search",    f.search);
  if (f.startDate) p.set("startDate", f.startDate);
  if (f.endDate)   p.set("endDate",   f.endDate);
  if (f.fuelType)  p.set("fuelType",  f.fuelType);
  if (f.status)    p.set("status",    f.status);
  p.set("limit",  String(limit));
  p.set("offset", String(offset));
  return p.toString();
}

export default function TransactionsPage() {
  const t = useTranslations("transactions");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const [txns,    setTxns]    = useState<Transaction[]>([]);
  const [total,   setTotal]   = useState(0);
  const [loading, setLoading] = useState(true);
  const [page,    setPage]    = useState(0);
  const [exporting, setExporting] = useState(false);
  const [filters, setFilters] = useState<Filters>({
    search: "", startDate: "", endDate: "", fuelType: "", status: "",
  });
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async (f: Filters, pg: number) => {
    setLoading(true);
    const qs = buildQueryString(f, PAGE_SIZE, pg * PAGE_SIZE);
    const res = await fetch(`/api/fleet/transactions?${qs}`);
    if (res.ok) {
      const d = await res.json();
      setTxns(d.transactions);
      setTotal(d.total);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setPage(0);
      load(filters, 0);
    }, 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [filters, load]);

  function handleFilterChange<K extends keyof Filters>(key: K, value: Filters[K]) {
    setFilters((f) => ({ ...f, [key]: value }));
  }

  async function exportCsv() {
    setExporting(true);
    try {
      const qs = buildQueryString(filters, 5000, 0);
      const res = await fetch(`/api/fleet/transactions?${qs}`);
      if (!res.ok) return;
      const { transactions: rows } = await res.json() as { transactions: Transaction[] };

      const headers = ["Date", "Vehicle", "Driver", "Station", "Fuel Type", "Liters", `Unit Price (${tCommon("currencyCode")})`, `Total (${tCommon("currencyCode")})`, "Odometer (km)", "Payment", "Status", "Subsidy", "Receipt No", "Anomaly"];
      const csvRows = rows.map((t) => [
        fmtDate(t.fueled_at),
        t.plate ?? "",
        t.driver_name ?? "",
        t.station_name ?? "",
        t.fuel_type,
        parseFloat(t.liters).toFixed(3),
        parseFloat(t.unit_price_myr).toFixed(4),
        parseFloat(t.total_myr).toFixed(2),
        t.odometer_km ? parseFloat(t.odometer_km).toFixed(1) : "",
        t.payment_method,
        t.status,
        t.subsidy_eligible ? "Yes" : "No",
        t.receipt_no ?? "",
        t.is_anomaly ? (t.anomaly_reason ?? "Yes") : "",
      ]);

      const csv = [headers, ...csvRows]
        .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
        .join("\n");

      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url  = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href     = url;
      link.download = `transactions_${new Date().toISOString().split("T")[0]}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  const totalPages = Math.ceil(total / PAGE_SIZE);

  const columns: Column<Transaction>[] = [
    {
      key: "fueled_at", header: t("colDateTime"), sortable: true,
      render: (r) => <span className="font-mono text-xs whitespace-nowrap">{fmtDate(r.fueled_at)}</span>,
    },
    {
      key: "plate", header: t("colVehicle"),
      render: (r) => (
        <div>
          <p className="font-mono font-medium text-foreground">{r.plate ?? "—"}</p>
          <p className="text-xs text-muted-foreground">{r.driver_name ?? "—"}</p>
        </div>
      ),
    },
    {
      key: "station_name", header: t("colStation"),
      render: (r) => <span className="text-sm">{r.station_name ?? "—"}</span>,
    },
    {
      key: "fuel_type", header: t("colFuel"),
      render: (r) => (
        <div className="text-xs">
          <p className="font-medium text-foreground">{r.fuel_type}</p>
          <p className="text-muted-foreground">{parseFloat(r.liters).toFixed(1)} L @ {tCommon("currencyCode")} {parseFloat(r.unit_price_myr).toFixed(4)}</p>
        </div>
      ),
    },
    {
      key: "total_myr", header: t("colTotal"), sortable: true,
      render: (r) => (
        <div className="text-right">
          <p className="font-mono font-medium text-foreground">{parseFloat(r.total_myr).toFixed(2)}</p>
          {r.subsidy_eligible && <span className="text-[10px] text-emerald-400">SUBSIDY</span>}
        </div>
      ),
    },
    {
      key: "odometer_km", header: t("colOdometer"),
      render: (r) => r.odometer_km
        ? <span className="font-mono text-xs">{parseFloat(r.odometer_km).toLocaleString()} km</span>
        : <span className="text-muted-foreground text-xs">—</span>,
    },
    {
      key: "payment_method", header: t("colPayment"),
      render: (r) => <span className="text-xs capitalize text-muted-foreground">{r.payment_method}</span>,
    },
    {
      key: "status", header: t("colStatus"),
      render: (r) => {
        if (r.is_anomaly) return <span className="text-xs text-red-400">⚠ {translateAnomalyReason(r.anomaly_reason ?? tCommon("status"), locale)}</span>;
        const s = r.status as "approved" | "pending" | "declined" | "flagged";
        return <StatusBadge status={s} />;
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{t("title")}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {(filters.search || filters.startDate || filters.endDate || filters.fuelType || filters.status)
              ? t("subtitleFiltered", { count: total.toLocaleString() })
              : t("subtitleAll", { count: total.toLocaleString() })}
          </p>
        </div>
        <button
          onClick={exportCsv}
          disabled={exporting || loading}
          className="flex items-center gap-2 text-sm bg-muted/40 border border-border text-foreground hover:bg-muted/60 px-4 py-2 rounded-lg font-medium transition-colors disabled:opacity-50"
        >
          <Download className="w-4 h-4" />
          {exporting ? tCommon("exporting") : tCommon("exportCsv")}
        </button>
      </div>

      {/* Filters */}
      <div className="fleet-card">
        <div className="flex items-center gap-2 mb-4 text-muted-foreground">
          <Filter className="w-4 h-4" />
          <span className="text-sm font-medium text-foreground">{tCommon("filters")}</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2">
            <span className="block text-xs invisible select-none">_</span>
            <div className="relative mt-1">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <input
                type="text"
                placeholder={t("searchPlaceholder")}
                value={filters.search}
                onChange={(e) => handleFilterChange("search", e.target.value)}
                className="pl-8 pr-3 py-2 w-full text-sm bg-muted/40 border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
              />
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">{t("fromDate")}</label>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => handleFilterChange("startDate", e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">{t("toDate")}</label>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => handleFilterChange("endDate", e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="text-xs text-muted-foreground">{t("fuelTypeLabel")}</label>
            <select
              value={filters.fuelType}
              onChange={(e) => handleFilterChange("fuelType", e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
            >
              {FUEL_TYPES.map((ft) => <option key={ft} value={ft}>{ft || t("allFuelTypes")}</option>)}
            </select>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">{t("statusLabel")}</label>
            <select
              value={filters.status}
              onChange={(e) => handleFilterChange("status", e.target.value)}
              className="mt-1 w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground focus:outline-none focus:border-primary capitalize"
            >
              {STATUSES.map((s) => <option key={s} value={s} className="capitalize">{s || t("allStatuses")}</option>)}
            </select>
          </div>
          {(filters.search || filters.startDate || filters.endDate || filters.fuelType || filters.status) && (
            <button
              onClick={() => setFilters({ search: "", startDate: "", endDate: "", fuelType: "", status: "" })}
              className="text-xs text-muted-foreground hover:text-foreground underline-offset-2 hover:underline self-end pb-2"
            >
              {tCommon("clearAll")}
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="fleet-card">
        <div className="flex items-center gap-2 mb-3">
          <p className="text-sm font-semibold text-foreground">{t("title")}</p>
          <InfoTooltip text={t("tooltipTable")} />
        </div>
        <DataTable
          columns={columns}
          data={txns}
          loading={loading}
          rowKey={(r) => r.id}
          emptyMessage={t("noMatch")}
        />

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4 pt-4 border-t border-border">
            <p className="text-sm text-muted-foreground">
              {t("showing", { from: page * PAGE_SIZE + 1, to: Math.min((page + 1) * PAGE_SIZE, total), total: total.toLocaleString() })}
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => { const p = page - 1; setPage(p); load(filters, p); }}
                disabled={page === 0 || loading}
                className="p-1.5 rounded hover:bg-accent/40 text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm text-foreground font-medium">
                {page + 1} / {totalPages}
              </span>
              <button
                onClick={() => { const p = page + 1; setPage(p); load(filters, p); }}
                disabled={page >= totalPages - 1 || loading}
                className="p-1.5 rounded hover:bg-accent/40 text-muted-foreground hover:text-foreground disabled:opacity-30 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
