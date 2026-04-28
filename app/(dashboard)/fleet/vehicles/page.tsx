"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, Pencil, PowerOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { InfoTooltip } from "@/components/shared/InfoTooltip";

const FUEL_TYPES = ["RON95", "RON97", "DIESEL", "DIESEL_B10", "EV"] as const;
const STATUSES   = ["active", "idle", "maintenance", "offline"] as const;

interface Vehicle {
  id: string;
  plate: string;
  make: string | null;
  model: string | null;
  year: number | null;
  fuel_type: string;
  status: string;
  odometer_km: string | null;
  fuel_level_pct: number | null;
  tank_capacity_l: number | null;
  has_fuel_sensor: boolean;
  driver_id: string | null;
  driver_name: string | null;
  last_fueled_at: string | null;
  last_spend_myr: string | null;
}

interface VehicleForm {
  plate: string; make: string; model: string;
  year: string; fuel_type: string; odometer_km: string; status: string;
}

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-MY", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function FuelBar({ pct, tankL }: { pct: number | null; tankL?: number | null }) {
  const p = pct ?? 0;
  const color = p > 50 ? "#10B981" : p > 20 ? "#F59E0B" : "#EF4444";
  const volL = tankL != null && pct != null ? Math.round(tankL * pct / 100) : null;
  return (
    <div className="flex flex-col gap-0.5 min-w-[80px]">
      <div className="flex items-center gap-2">
        <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
          <div className="h-full rounded-full transition-all" style={{ width: `${p}%`, background: color }} />
        </div>
        <span className="text-xs font-mono text-muted-foreground w-7 text-right">{p}%</span>
      </div>
      {volL != null && (
        <span className="text-[10px] font-mono text-muted-foreground/70 text-right">{volL} L</span>
      )}
    </div>
  );
}

export default function VehiclesPage() {
  const router = useRouter();
  const t = useTranslations("vehicles");
  const tCommon = useTranslations("common");
  const tStatus = useTranslations("status");

  const [vehicles,  setVehicles]  = useState<Vehicle[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [search,    setSearch]    = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showModal, setShowModal] = useState(false);
  const [editId,    setEditId]    = useState<string | null>(null);
  const [form, setForm] = useState<VehicleForm>({
    plate: "", make: "", model: "",
    year: String(new Date().getFullYear()),
    fuel_type: "RON95", odometer_km: "0", status: "idle",
  });
  const [saving,  setSaving]  = useState(false);
  const [formErr, setFormErr] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/fleet/vehicles");
    if (res.ok) {
      const d = await res.json();
      setVehicles(d.vehicles);
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = vehicles.filter((v) => {
    const matchStatus = statusFilter === "all" || v.status === statusFilter;
    const s = search.toLowerCase();
    const matchSearch =
      !s ||
      v.plate.toLowerCase().includes(s) ||
      (v.driver_name ?? "").toLowerCase().includes(s) ||
      (v.make ?? "").toLowerCase().includes(s) ||
      (v.model ?? "").toLowerCase().includes(s);
    return matchStatus && matchSearch;
  });

  const counts = {
    all:         vehicles.length,
    active:      vehicles.filter((v) => v.status === "active").length,
    idle:        vehicles.filter((v) => v.status === "idle").length,
    maintenance: vehicles.filter((v) => v.status === "maintenance").length,
    offline:     vehicles.filter((v) => v.status === "offline").length,
  };

  function openAdd() {
    setEditId(null);
    setForm({ plate: "", make: "", model: "", year: String(new Date().getFullYear()), fuel_type: "RON95", odometer_km: "0", status: "idle" });
    setFormErr("");
    setShowModal(true);
  }

  function openEdit(v: Vehicle) {
    setEditId(v.id);
    setForm({
      plate: v.plate, make: v.make ?? "", model: v.model ?? "",
      year: String(v.year ?? new Date().getFullYear()),
      fuel_type: v.fuel_type, odometer_km: String(v.odometer_km ?? "0"), status: v.status,
    });
    setFormErr("");
    setShowModal(true);
  }

  async function handleSave() {
    if (!form.plate.trim() || !form.make.trim() || !form.model.trim() || !form.year || !form.fuel_type) {
      setFormErr(t("fillRequired"));
      return;
    }
    setSaving(true);
    setFormErr("");
    try {
      const payload = { ...form, year: parseInt(form.year), odometer_km: parseFloat(form.odometer_km) || 0 };
      const res = editId
        ? await fetch(`/api/fleet/vehicles/${editId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
        : await fetch("/api/fleet/vehicles", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!res.ok) {
        const d = await res.json();
        setFormErr(d.error ?? t("saveFailed"));
      } else {
        setShowModal(false);
        load();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(v: Vehicle) {
    if (!confirm(t("deactivateConfirm", { plate: v.plate }))) return;
    await fetch(`/api/fleet/vehicles/${v.id}`, { method: "DELETE" });
    load();
  }

  const columns: Column<Vehicle>[] = [
    {
      key: "plate", header: t("colPlate"), sortable: true,
      render: (row) => (
        <button onClick={() => router.push(`/fleet/vehicles/${row.id}`)} className="text-left group">
          <p className="font-mono font-bold text-primary group-hover:underline">{row.plate}</p>
          <p className="text-xs text-muted-foreground">{row.year} {row.make} {row.model}</p>
        </button>
      ),
    },
    {
      key: "fuel_type", header: t("colFuel"),
      render: (row) => <span className="text-xs font-mono font-medium text-foreground bg-muted/40 px-2 py-0.5 rounded">{row.fuel_type}</span>,
    },
    {
      key: "status", header: t("colStatus"),
      render: (row) => (
        <StatusBadge
          status={row.status as "active" | "idle" | "maintenance" | "offline"}
          pulse={row.status === "active"}
        />
      ),
    },
    {
      key: "fuel_level_pct", header: t("colFuelLevel"),
      render: (row) => <FuelBar pct={row.fuel_level_pct} tankL={row.tank_capacity_l} />,
    },
    {
      key: "driver_name", header: t("colDriver"),
      render: (row) => row.driver_name
        ? <span className="text-sm text-foreground">{row.driver_name}</span>
        : <span className="text-xs text-muted-foreground italic">{tCommon("unassigned")}</span>,
    },
    {
      key: "odometer_km", header: t("colOdometer"), sortable: true,
      render: (row) => (
        <span className="font-mono text-sm">
          {parseFloat(row.odometer_km ?? "0").toLocaleString()} km
        </span>
      ),
    },
    {
      key: "last_fueled_at", header: t("colLastFueled"), sortable: true,
      render: (row) => <span className="text-xs text-muted-foreground">{fmtDate(row.last_fueled_at)}</span>,
    },
    {
      key: "id", header: "",
      render: (row) => (
        <div className="flex items-center gap-1">
          <button
            onClick={(e) => { e.stopPropagation(); openEdit(row); }}
            className="p-1.5 rounded hover:bg-accent/40 text-muted-foreground hover:text-foreground transition-colors"
            title={tCommon("edit")}
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          {row.status !== "offline" && (
            <button
              onClick={(e) => { e.stopPropagation(); handleDeactivate(row); }}
              className="p-1.5 rounded hover:bg-red-500/20 text-muted-foreground hover:text-red-400 transition-colors"
              title={tCommon("delete")}
            >
              <PowerOff className="w-3.5 h-3.5" />
            </button>
          )}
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
          <p className="text-sm text-muted-foreground mt-0.5">{t("subtitle", { count: vehicles.length })}</p>
        </div>
        <button
          onClick={openAdd}
          className="flex items-center gap-2 text-sm bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-lg font-medium transition-colors"
        >
          <Plus className="w-4 h-4" />
          {t("addVehicle")}
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap items-center">
        {(["all", "active", "idle", "maintenance", "offline"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize transition-colors ${
              statusFilter === s
                ? "bg-primary text-primary-foreground"
                : "bg-muted/40 text-muted-foreground hover:text-foreground hover:bg-muted/60"
            }`}
          >
            {s === "all" ? tCommon("all") : tStatus(s)} <span className="opacity-60">({counts[s]})</span>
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
          <InfoTooltip text={t("tooltipVehicleTable")} />
        </div>
        <DataTable
          columns={columns}
          data={filtered}
          loading={loading}
          rowKey={(r) => r.id}
          emptyMessage={t("noVehiclesFound")}
        />
      </div>

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-xl w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between p-6 border-b border-border">
              <h2 className="text-lg font-semibold text-foreground">
                {editId ? t("editVehicle") : t("addVehicle")}
              </h2>
              <button onClick={() => setShowModal(false)} className="text-muted-foreground hover:text-foreground text-xl leading-none">×</button>
            </div>
            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              {formErr && (
                <p className="text-sm text-red-400 bg-red-400/10 border border-red-400/20 rounded-lg px-3 py-2">{formErr}</p>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{t("formPlate")}</label>
                  <input
                    value={form.plate}
                    onChange={(e) => setForm((f) => ({ ...f, plate: e.target.value.toUpperCase() }))}
                    placeholder={t("formPlatePlaceholder")}
                    className="mt-1 w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{t("formYear")}</label>
                  <input
                    type="number" min={2000} max={2035}
                    value={form.year}
                    onChange={(e) => setForm((f) => ({ ...f, year: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{t("formMake")}</label>
                  <input
                    value={form.make}
                    onChange={(e) => setForm((f) => ({ ...f, make: e.target.value }))}
                    placeholder={t("formMakePlaceholder")}
                    className="mt-1 w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{t("formModel")}</label>
                  <input
                    value={form.model}
                    onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
                    placeholder={t("formModelPlaceholder")}
                    className="mt-1 w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{t("formFuelType")}</label>
                  <select
                    value={form.fuel_type}
                    onChange={(e) => setForm((f) => ({ ...f, fuel_type: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
                  >
                    {FUEL_TYPES.map((ft) => <option key={ft} value={ft}>{ft}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{t("formOdometer")}</label>
                  <input
                    type="number" min={0}
                    value={form.odometer_km}
                    onChange={(e) => setForm((f) => ({ ...f, odometer_km: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
                  />
                </div>
                {editId && (
                  <div className="col-span-2">
                    <label className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{t("formStatus")}</label>
                    <select
                      value={form.status}
                      onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
                      className="mt-1 w-full px-3 py-2 text-sm bg-muted/40 border border-border rounded-lg text-foreground focus:outline-none focus:border-primary capitalize"
                    >
                      {STATUSES.map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
                    </select>
                  </div>
                )}
              </div>
            </div>
            <div className="flex gap-3 p-6 border-t border-border">
              <button
                onClick={() => setShowModal(false)}
                className="flex-1 px-4 py-2 text-sm border border-border rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors"
              >
                {tCommon("cancel")}
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {saving ? tCommon("saving") : editId ? t("saveChanges") : t("addVehicle")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
