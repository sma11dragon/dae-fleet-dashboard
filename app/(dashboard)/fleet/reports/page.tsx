"use client";

import { useState } from "react";
import {
  BarChart3, ShieldCheck, BadgePercent, Users,
  Download, Loader2, FileText,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { InfoTooltip } from "@/components/shared/InfoTooltip";

type ReportType = "fuel_summary" | "compliance" | "subsidy" | "driver_performance";

interface ReportConfig {
  type: ReportType;
  labelKey: string;
  descKey: string;
  tooltipKey: string;
  icon: React.ReactNode;
  columns: { key: string; labelKey: string; englishLabel: string; numeric?: boolean }[];
}

const REPORTS: ReportConfig[] = [
  {
    type: "fuel_summary",
    labelKey: "fuelSummaryLabel",
    descKey: "fuelSummaryDesc",
    tooltipKey: "fuelSummaryTooltip",
    icon: <BarChart3 className="w-6 h-6" />,
    columns: [
      { key: "plate",            labelKey: "colPlate",      englishLabel: "Plate" },
      { key: "vehicle",          labelKey: "colVehicle",    englishLabel: "Vehicle" },
      { key: "tx_count",         labelKey: "colFills",      englishLabel: "Fills",         numeric: true },
      { key: "total_liters",     labelKey: "colLitres",     englishLabel: "Litres",        numeric: true },
      { key: "total_myr",        labelKey: "colTotalMyr",   englishLabel: "Total (MYR)",   numeric: true },
      { key: "avg_per_fill",     labelKey: "colAvgFill",    englishLabel: "Avg / Fill",    numeric: true },
      { key: "last_transaction", labelKey: "colLastFueled", englishLabel: "Last Fueled" },
    ],
  },
  {
    type: "compliance",
    labelKey: "complianceLabel",
    descKey: "complianceDesc",
    tooltipKey: "complianceTooltip",
    icon: <ShieldCheck className="w-6 h-6" />,
    columns: [
      { key: "fueled_at",      labelKey: "colDate",     englishLabel: "Date" },
      { key: "plate",          labelKey: "colPlate",    englishLabel: "Plate" },
      { key: "driver_name",    labelKey: "colDriver",   englishLabel: "Driver" },
      { key: "station_name",   labelKey: "colStation",  englishLabel: "Station" },
      { key: "fuel_type",      labelKey: "colFuel",     englishLabel: "Fuel" },
      { key: "liters",         labelKey: "colLitres",   englishLabel: "Litres",       numeric: true },
      { key: "total_myr",      labelKey: "colTotalMyr", englishLabel: "Total (MYR)",  numeric: true },
      { key: "status",         labelKey: "colStatus",   englishLabel: "Status" },
      { key: "anomaly_reason", labelKey: "colReason",   englishLabel: "Reason" },
    ],
  },
  {
    type: "subsidy",
    labelKey: "subsidyLabel",
    descKey: "subsidyDesc",
    tooltipKey: "subsidyTooltip",
    icon: <BadgePercent className="w-6 h-6" />,
    columns: [
      { key: "created_at",     labelKey: "colDate",      englishLabel: "Date" },
      { key: "plate",          labelKey: "colPlate",     englishLabel: "Plate" },
      { key: "driver_name",    labelKey: "colDriver",    englishLabel: "Driver" },
      { key: "fuel_type",      labelKey: "colFuel",      englishLabel: "Fuel" },
      { key: "liters_claimed", labelKey: "colLitres",    englishLabel: "Litres",       numeric: true },
      { key: "amount_myr",     labelKey: "colTotalMyr",  englishLabel: "Total (MYR)",  numeric: true },
      { key: "status",         labelKey: "colStatus",    englishLabel: "Status" },
      { key: "kpdn_ref",       labelKey: "colKpdnRef",   englishLabel: "KPDN Ref" },
      { key: "submitted_at",   labelKey: "colSubmitted", englishLabel: "Submitted" },
      { key: "approved_at",    labelKey: "colApproved",  englishLabel: "Approved" },
    ],
  },
  {
    type: "driver_performance",
    labelKey: "driverPerfLabel",
    descKey: "driverPerfDesc",
    tooltipKey: "driverPerfTooltip",
    icon: <Users className="w-6 h-6" />,
    columns: [
      { key: "full_name",        labelKey: "colDriver",     englishLabel: "Driver" },
      { key: "ic_number",        labelKey: "colIcNo",       englishLabel: "IC No." },
      { key: "benchmark_score",  labelKey: "colScore",      englishLabel: "Score",        numeric: true },
      { key: "tx_count",         labelKey: "colFills",      englishLabel: "Fills",        numeric: true },
      { key: "total_myr",        labelKey: "colTotalMyr",   englishLabel: "Total (MYR)",  numeric: true },
      { key: "avg_per_fill",     labelKey: "colAvgFill",    englishLabel: "Avg / Fill",   numeric: true },
      { key: "anomaly_count",    labelKey: "colAnomalies",  englishLabel: "Anomalies",    numeric: true },
      { key: "last_transaction", labelKey: "colLastActive", englishLabel: "Last Active" },
    ],
  },
];

function fmtCell(key: string, val: unknown): string {
  if (val == null) return "—";
  if (typeof val === "boolean") return val ? "Yes" : "No";
  const s = String(val);
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    return new Date(s).toLocaleString("en-MY", { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return new Date(s).toLocaleDateString("en-MY", { month: "short", day: "numeric", year: "numeric" });
  }
  void key;
  return s;
}

export default function ReportsPage() {
  const t = useTranslations("reports");
  const tCommon = useTranslations("common");
  const [selected, setSelected] = useState<ReportType | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate,   setEndDate]   = useState("");
  const [loading,   setLoading]   = useState(false);
  const [results,   setResults]   = useState<Record<string, unknown>[] | null>(null);
  const [resultType, setResultType] = useState<ReportType | null>(null);

  const config = REPORTS.find((r) => r.type === selected);

  async function generate() {
    if (!selected) return;
    setLoading(true);
    setResults(null);
    try {
      const p = new URLSearchParams({ type: selected });
      if (startDate) p.set("startDate", startDate);
      if (endDate)   p.set("endDate",   endDate);
      const res = await fetch(`/api/fleet/reports?${p}`);
      if (res.ok) {
        const d = await res.json();
        setResults(d.rows);
        setResultType(selected);
      }
    } finally {
      setLoading(false);
    }
  }

  function downloadCsv() {
    if (!results || !resultType) return;
    const cfg = REPORTS.find((r) => r.type === resultType);
    if (!cfg) return;

    const headers = cfg.columns.map((c) => c.englishLabel);
    const rows = results.map((row) =>
      cfg.columns.map((c) => {
        const val = row[c.key];
        return `"${fmtCell(c.key, val).replace(/"/g, '""')}"`;
      }).join(",")
    );
    const csv = [headers.map((h) => `"${h}"`).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url  = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href     = url;
    link.download = `${resultType}_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground">{t("title")}</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{t("subtitle")}</p>
      </div>

      {/* Report Template Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {REPORTS.map((r) => (
          <div
            key={r.type}
            role="button"
            tabIndex={0}
            onClick={() => { setSelected(r.type); setResults(null); }}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { setSelected(r.type); setResults(null); } }}
            className={`fleet-card text-left transition-all cursor-pointer ${
              selected === r.type
                ? "border-primary ring-1 ring-primary/30"
                : "hover:border-primary/30"
            }`}
          >
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${
              selected === r.type ? "bg-primary text-primary-foreground" : "bg-muted/40 text-muted-foreground"
            }`}>
              {r.icon}
            </div>
            <div className="flex items-center gap-1.5">
              <p className="font-semibold text-foreground text-sm">{t(r.labelKey as Parameters<typeof t>[0])}</p>
              <InfoTooltip text={t(r.tooltipKey as Parameters<typeof t>[0])} />
            </div>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{t(r.descKey as Parameters<typeof t>[0])}</p>
          </div>
        ))}
      </div>

      {/* Generate Panel */}
      {selected && (
        <div className="fleet-card">
          <div className="flex items-center gap-2 mb-4">
            <FileText className="w-4 h-4 text-muted-foreground" />
            <h2 className="text-sm font-semibold text-foreground">
              {config ? t(config.labelKey as Parameters<typeof t>[0]) : ""} — {tCommon("parameters")}
            </h2>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{t("fromDate")}</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-1 block px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{t("toDate")}</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="mt-1 block px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
              />
            </div>
            <button
              onClick={generate}
              disabled={loading}
              className="flex items-center gap-2 px-5 py-2 text-sm bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <BarChart3 className="w-4 h-4" />}
              {loading ? tCommon("generating") : tCommon("generate")}
            </button>
          </div>
        </div>
      )}

      {/* Results Table */}
      {results !== null && resultType && (
        <div className="fleet-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                {t("resultsLabel", { label: t(REPORTS.find((r) => r.type === resultType)!.labelKey as Parameters<typeof t>[0]) })}
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">{t("rowsCount", { count: results.length })}</p>
            </div>
            <button
              onClick={downloadCsv}
              className="flex items-center gap-2 text-sm bg-muted/40 border border-border text-foreground hover:bg-muted/60 px-4 py-2 rounded-lg font-medium transition-colors"
            >
              <Download className="w-4 h-4" />
              {tCommon("downloadCsv")}
            </button>
          </div>

          {results.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <BarChart3 className="w-10 h-10 mb-3 opacity-40" />
              <p className="text-sm">{t("noData")}</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    {REPORTS.find((r) => r.type === resultType)?.columns.map((col) => (
                      <th
                        key={col.key}
                        className={`px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap ${col.numeric ? "text-right" : "text-left"}`}
                      >
                        {t(col.labelKey as Parameters<typeof t>[0])}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {results.map((row, i) => (
                    <tr
                      key={i}
                      className={`border-b border-border/50 ${i % 2 === 0 ? "bg-card" : "bg-muted/10"}`}
                    >
                      {REPORTS.find((r) => r.type === resultType)?.columns.map((col) => (
                        <td
                          key={col.key}
                          className={`px-4 py-3 text-foreground ${col.numeric ? "text-right font-mono" : ""}`}
                        >
                          {fmtCell(col.key, row[col.key])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
