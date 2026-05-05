"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { InfoTooltip } from "@/components/shared/InfoTooltip";

const FUEL_TYPES = ["RON95", "RON97", "DIESEL", "DIESEL_B10", "EV"] as const;

interface Driver {
  id: string;
  full_name: string;
  ic_number: string;
  phone: string;
  email: string | null;
  license_no: string | null;
  license_expiry: string | null;
  status: string;
  daily_limit_myr: string;
  daily_limit_liters: string;
  allowed_fuel_types: string;
  benchmark_score: number | null;
  assigned_plate: string | null;
  tx_count: string;
  total_spend_myr: string;
}

interface DriverForm {
  full_name: string; ic_number: string; phone: string; email: string;
  license_no: string; license_expiry: string;
  daily_limit_myr: string; daily_limit_liters: string;
  allowed_fuel_types: string[];
}

function ScoreRing({ score }: { score: number | null }) {
  const s = score ?? 0;
  const size = 36;
  const r = (size - 6) / 2;
  const circ = 2 * Math.PI * r;
  const dash = (s / 100) * circ;
  const color = s >= 75 ? "#10B981" : s >= 50 ? "#F59E0B" : "#EF4444";
  return (
    <div className="flex items-center gap-1.5">
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="hsl(var(--border))" strokeWidth={4} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={color} strokeWidth={4}
          strokeDasharray={`${dash} ${circ - dash}`}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <text x={size / 2} y={size / 2 + 4} textAnchor="middle" fontSize={10} fontWeight="700" fill="currentColor">{s}</text>
      </svg>
      <span className="text-xs text-muted-foreground">/ 100</span>
    </div>
  );
}

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-MY", { year: "numeric", month: "short", day: "numeric" });
}

export default function DriversPage() {
  const router = useRouter();
  const t = useTranslations("drivers");
  const tCommon = useTranslations("common");
  const tStatus = useTranslations("status");

  const [drivers,      setDrivers]      = useState<Driver[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [search,       setSearch]       = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showModal,    setShowModal]    = useState(false);
  const [form, setForm] = useState<DriverForm>({
    full_name: "", ic_number: "", phone: "", email: "",
    license_no: "", license_expiry: "",
    daily_limit_myr: "200", daily_limit_liters: "60",
    allowed_fuel_types: ["RON95"],
  });
  const [saving,  setSaving]  = useState(false);
  const [formErr, setFormErr] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/fleet/drivers");
    if (res.ok) {
      const d = await res.json();
      setDrivers(d.drivers);
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = drivers.filter((d) => {
    const matchStatus = statusFilter === "all" || d.status === statusFilter;
    const s = search.toLowerCase();
    const matchSearch =
      !s ||
      d.full_name.toLowerCase().includes(s) ||
      d.ic_number.toLowerCase().includes(s) ||
      d.phone.includes(s) ||
      (d.assigned_plate ?? "").toLowerCase().includes(s);
    return matchStatus && matchSearch;
  });

  const counts = {
    all:      drivers.length,
    active:   drivers.filter((d) => d.status === "active").length,
    inactive: drivers.filter((d) => d.status === "inactive").length,
    suspended:drivers.filter((d) => d.status === "suspended").length,
  };

  function toggleFuelType(ft: string) {
    setForm((f) => ({
      ...f,
      allowed_fuel_types: f.allowed_fuel_types.includes(ft)
        ? f.allowed_fuel_types.filter((x) => x !== ft)
        : [...f.allowed_fuel_types, ft],
    }));
  }

  async function handleSave() {
    if (!form.full_name.trim() || !form.ic_number.trim() || !form.phone.trim()) {
      setFormErr(t("nameIcPhoneRequired"));
      return;
    }
    if (form.allowed_fuel_types.length === 0) {
      setFormErr(t("selectFuelType"));
      return;
    }
    setSaving(true);
    setFormErr("");
    try {
      const res = await fetch("/api/fleet/drivers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          daily_limit_myr:    parseFloat(form.daily_limit_myr) || 200,
          daily_limit_liters: parseFloat(form.daily_limit_liters) || 60,
          license_expiry: form.license_expiry || undefined,
          email: form.email || undefined,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        setFormErr(d.error ?? t("addFailed"));
      } else {
        setShowModal(false);
        load();
      }
    } finally {
      setSaving(false);
    }
  }

  const columns: Column<Driver>[] = [
    {
      key: "full_name", header: t("colName"), sortable: true,
      render: (row) => (
        <button onClick={() => router.push(`/fleet/drivers/${row.id}`)} className="text-left group">
          <p className="font-semibold text-foreground group-hover:text-primary transition-colors">{row.full_name}</p>
          <p className="text-xs text-muted-foreground font-mono">{row.ic_number}</p>
        </button>
      ),
    },
    {
      key: "phone", header: t("colContact"),
      render: (row) => (
        <div className="text-sm">
          <p className="text-foreground">{row.phone}</p>
          {row.email && <p className="text-xs text-muted-foreground">{row.email}</p>}
        </div>
      ),
    },
    {
      key: "assigned_plate", header: t("colVehicle"),
      render: (row) => row.assigned_plate
        ? <span className="font-mono text-sm text-foreground bg-muted/40 px-2 py-0.5 rounded">{row.assigned_plate}</span>
        : <span className="text-xs text-muted-foreground italic">{tCommon("unassigned")}</span>,
    },
    {
      key: "license_expiry", header: t("colLicenseExpiry"),
      render: (row) => {
        if (!row.license_expiry) return <span className="text-xs text-muted-foreground">—</span>;
        const expired = new Date(row.license_expiry) < new Date();
        return (
          <span className={`text-xs ${expired ? "text-red-400" : "text-muted-foreground"}`}>
            {expired ? "⚠ " : ""}{fmtDate(row.license_expiry)}
          </span>
        );
      },
    },
    {
      key: "daily_limit_myr", header: t("colDailyLimit"),
      render: (row) => (
        <div className="text-xs">
          <p className="font-mono text-foreground">{tCommon("currencyCode")} {parseFloat(row.daily_limit_myr).toFixed(0)}</p>
          <p className="text-muted-foreground">{parseFloat(row.daily_limit_liters).toFixed(0)} L</p>
        </div>
      ),
    },
    {
      key: "status", header: t("colStatus"),
      render: (row) => (
        <StatusBadge
          status={(row.status === "inactive" ? "offline" : row.status) as "active" | "offline" | "suspended"}
          pulse={row.status === "active"}
        />
      ),
    },
    {
      key: "benchmark_score", header: t("colScore"), sortable: true,
      render: (row) => <ScoreRing score={row.benchmark_score} />,
    },
    {
      key: "total_spend_myr", header: t("colTotalSpend"), sortable: true,
      render: (row) => (
        <div className="text-right">
          <p className="font-mono text-sm text-foreground">{tCommon("currencyCode")} {parseFloat(row.total_spend_myr).toLocaleString("en-MY", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</p>
          <p className="text-xs text-muted-foreground">{t("fills", { count: parseInt(row.tx_count) })}</p>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{t("title")}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{t("subtitle", { count: drivers.length })}</p>
        </div>
        <button
          onClick={() => { setFormErr(""); setForm({ full_name: "", ic_number: "", phone: "", email: "", license_no: "", license_expiry: "", daily_limit_myr: "200", daily_limit_liters: "60", allowed_fuel_types: ["RON95"] }); setShowModal(true); }}
          className="flex items-center gap-2 text-sm bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-lg font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          {t("addDriver")}
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap items-center">
        {(["all", "active", "inactive", "suspended"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize transition-colors ${
              statusFilter === s
                ? "bg-primary text-primary-foreground"
                : "bg-muted/40 text-muted-foreground hover:text-foreground hover:bg-muted/60"
            }`}
          >
            {s === "all" ? tCommon("all") : tStatus(s as Parameters<typeof tStatus>[0])} <span className="opacity-60">({counts[s as keyof typeof counts] ?? 0})</span>
          </button>
        ))}
        <div className="ml-auto relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder={t("searchPlaceholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 pr-3 py-1.5 text-sm bg-muted/40 border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary w-56"
          />
        </div>
      </div>

      {/* Table */}
      <div className="fleet-card">
        <div className="flex items-center gap-2 mb-3">
          <p className="text-sm font-semibold text-foreground">{t("title")}</p>
          <InfoTooltip text={t("tooltipDriverTable")} />
        </div>
        <DataTable
          columns={columns}
          data={filtered}
          loading={loading}
          rowKey={(r) => r.id}
          onRowClick={(row) => router.push(`/fleet/drivers/${row.id}`)}
          emptyMessage={t("noDriversFound")}
        />
      </div>

      {/* Add Driver Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-xl w-full max-w-lg shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-border">
              <h2 className="text-lg font-semibold text-foreground">{t("addDriver")}</h2>
              <button onClick={() => setShowModal(false)} className="text-muted-foreground hover:text-foreground text-xl leading-none">×</button>
            </div>
            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              {formErr && (
                <p className="text-sm text-red-400 bg-red-400/10 border border-red-400/20 rounded-lg px-3 py-2">{formErr}</p>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{t("formFullName")}</label>
                  <input value={form.full_name} onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))} placeholder={t("formFullNamePlaceholder")} className="mt-1 w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{t("formIcNumber")}</label>
                  <input value={form.ic_number} onChange={(e) => setForm((f) => ({ ...f, ic_number: e.target.value }))} placeholder={t("formIcPlaceholder")} className="mt-1 w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary font-mono" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{t("formPhone")}</label>
                  <input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} placeholder={t("formPhonePlaceholder")} className="mt-1 w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{t("formEmail")}</label>
                  <input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} placeholder={t("formOptional")} className="mt-1 w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{t("formLicenseNo")}</label>
                  <input value={form.license_no} onChange={(e) => setForm((f) => ({ ...f, license_no: e.target.value }))} placeholder={t("formOptional")} className="mt-1 w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{t("formLicenseExpiry")}</label>
                  <input type="date" value={form.license_expiry} onChange={(e) => setForm((f) => ({ ...f, license_expiry: e.target.value }))} className="mt-1 w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground focus:outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{t("formDailyLimitMyr")}</label>
                  <input type="number" min={0} value={form.daily_limit_myr} onChange={(e) => setForm((f) => ({ ...f, daily_limit_myr: e.target.value }))} className="mt-1 w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground focus:outline-none focus:border-primary" />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{t("formDailyLimitLiters")}</label>
                  <input type="number" min={0} value={form.daily_limit_liters} onChange={(e) => setForm((f) => ({ ...f, daily_limit_liters: e.target.value }))} className="mt-1 w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground focus:outline-none focus:border-primary" />
                </div>
                <div className="col-span-2">
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{t("formAllowedFuelTypes")}</label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {FUEL_TYPES.map((ft) => (
                      <button
                        key={ft}
                        type="button"
                        onClick={() => toggleFuelType(ft)}
                        className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                          form.allowed_fuel_types.includes(ft)
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-muted/40 text-muted-foreground border-border hover:border-primary/40"
                        }`}
                      >
                        {ft}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex gap-3 p-6 border-t border-border">
              <button onClick={() => setShowModal(false)} className="flex-1 px-4 py-2 text-sm border border-border rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors">{tCommon("cancel")}</button>
              <button onClick={handleSave} disabled={saving} className="flex-1 px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50">
                {saving ? t("adding") : t("addDriver")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
