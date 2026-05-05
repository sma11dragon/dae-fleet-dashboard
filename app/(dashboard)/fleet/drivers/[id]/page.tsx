"use client";

import { use, useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import {
  ArrowLeft, User, Phone, Mail, CreditCard, Fuel, Calendar, Car,
  CarFront, X,
} from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { RoleBadge } from "@/components/shared/RoleBadge";

interface Driver {
  id: string; full_name: string; ic_number: string; phone: string; email: string | null;
  license_no: string | null; license_expiry: string | null; status: string;
  daily_limit_myr: string; daily_limit_liters: string; allowed_fuel_types: string;
  benchmark_score: number | null; created_at: string;
  assigned_plate: string | null; assigned_vehicle_id: string | null;
}

interface Transaction {
  id: string; fueled_at: string; plate: string | null; station_name: string | null;
  fuel_type: string; liters: string; total_myr: string; is_anomaly: boolean;
  anomaly_reason: string | null; subsidy_eligible: boolean;
}

interface Stats {
  tx_count: string; total_myr: string; avg_myr: string; this_month_myr: string;
}

interface VehicleAssignment {
  id: string;
  vehicle_id: string;
  plate: string;
  make: string;
  model: string;
  vehicle_status: string;
  fuel_type: string;
  is_primary: boolean;
  valid_from: string;
  valid_until: string | null;
  assigned_by_name: string | null;
  notes: string | null;
  created_at: string;
  is_active: boolean;
}

interface VehicleOption {
  id: string;
  plate: string;
  make: string;
  model: string;
  status: string;
  fuel_type: string;
}

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-MY", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function fmtDateOnly(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-MY", { year: "numeric", month: "short", day: "numeric" });
}

function ScoreRing({ score, label }: { score: number | null; label: string }) {
  const s = score ?? 0;
  const size = 96;
  const r = (size - 10) / 2;
  const circ = 2 * Math.PI * r;
  const dash = (s / 100) * circ;
  const color = s >= 75 ? "#10B981" : s >= 50 ? "#F59E0B" : "#EF4444";
  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="hsl(var(--border))" strokeWidth={8} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={color} strokeWidth={8}
          strokeDasharray={`${dash} ${circ - dash}`}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <text x={size / 2} y={size / 2 + 6} textAnchor="middle" fontSize={22} fontWeight="800" fill="currentColor">{s}</text>
      </svg>
      <p className="text-xs text-muted-foreground mt-1">{label}</p>
    </div>
  );
}

export default function DriverDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "FLEET_ADMIN";
  const t = useTranslations("DriverDetail");
  const tCommon = useTranslations("common");

  const [driver,   setDriver]   = useState<Driver | null>(null);
  const [txns,     setTxns]     = useState<Transaction[]>([]);
  const [stats,    setStats]    = useState<Stats | null>(null);
  const [loading,  setLoading]  = useState(true);
  const [notFound, setNotFound] = useState(false);

  // ── Assignments tab state ─────────────────────────────────────────────────
  const [activeTab,         setActiveTab]         = useState<"overview" | "vehicles">("overview");
  const [assignments,       setAssignments]       = useState<VehicleAssignment[]>([]);
  const [assignLoading,     setAssignLoading]     = useState(false);
  const [showAssignModal,   setShowAssignModal]   = useState(false);
  const [vehicleOptions,    setVehicleOptions]    = useState<VehicleOption[]>([]);
  const [revokeId,          setRevokeId]          = useState<string | null>(null);
  const [saving,            setSaving]            = useState(false);

  useEffect(() => {
    fetch(`/api/fleet/drivers/${id}`)
      .then((r) => {
        if (r.status === 404) { setNotFound(true); return null; }
        return r.json();
      })
      .then((d) => {
        if (!d) return;
        setDriver(d.driver);
        setTxns(d.transactions);
        setStats(d.stats);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const fetchAssignments = useCallback(() => {
    setAssignLoading(true);
    fetch(`/api/fleet/drivers/${id}/assignments`)
      .then(r => r.json())
      .then(d => setAssignments(d.assignments ?? []))
      .finally(() => setAssignLoading(false));
  }, [id]);

  useEffect(() => {
    if (activeTab === "vehicles" && assignments.length === 0) fetchAssignments();
  }, [activeTab, assignments.length, fetchAssignments]);

  const openAssignModal = () => {
    fetch(`/api/fleet/vehicles`)
      .then(r => r.json())
      .then(d => setVehicleOptions((d.vehicles ?? []) as VehicleOption[]));
    setShowAssignModal(true);
  };

  const txCols: Column<Transaction>[] = [
    {
      key: "fueled_at", header: t("colTxDate"), sortable: true,
      render: (r) => <span className="font-mono text-xs">{fmtDate(r.fueled_at)}</span>,
    },
    {
      key: "plate", header: t("colTxVehicle"),
      render: (r) => r.plate
        ? <span className="font-mono text-sm text-foreground bg-muted/40 px-2 py-0.5 rounded">{r.plate}</span>
        : <span className="text-muted-foreground text-xs">—</span>,
    },
    {
      key: "station_name", header: t("colTxStation"),
      render: (r) => <span className="text-sm">{r.station_name ?? "—"}</span>,
    },
    {
      key: "fuel_type", header: t("colTxFuel"),
      render: (r) => (
        <div className="text-xs">
          <p className="font-medium text-foreground">{r.fuel_type}</p>
          <p className="text-muted-foreground">{parseFloat(r.liters).toFixed(1)} L</p>
        </div>
      ),
    },
    {
      key: "total_myr", header: t("colTxAmount"), sortable: true,
      render: (r) => (
        <div className="text-right">
          <p className="font-mono font-medium text-foreground">{tCommon("currencyCode")} {parseFloat(r.total_myr).toFixed(2)}</p>
          {r.subsidy_eligible && <span className="text-[10px] text-emerald-400">SUBSIDY</span>}
        </div>
      ),
    },
    {
      key: "is_anomaly", header: t("colTxStatus"),
      render: (r) => r.is_anomaly
        ? <span className="text-xs text-red-400">⚠ {r.anomaly_reason ?? t("txAnomaly")}</span>
        : <span className="text-xs text-emerald-400">{t("txOk")}</span>,
    },
  ];

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-40 animate-pulse bg-muted rounded" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => <div key={i} className="fleet-card h-40 animate-pulse bg-muted/30" />)}
        </div>
      </div>
    );
  }

  if (notFound || !driver) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4">
        <User className="w-12 h-12 text-muted-foreground" />
        <p className="text-muted-foreground">{t("notFound")}</p>
        <button onClick={() => router.back()} className="text-sm text-primary hover:underline">{t("goBack")}</button>
      </div>
    );
  }

  const fuelTypes = String(driver.allowed_fuel_types).replace(/[{}]/g, "").split(",").filter(Boolean);

  return (
    <div className="space-y-6">
      {/* Back + Header */}
      <div className="flex items-start gap-4">
        <button
          onClick={() => router.back()}
          className="mt-1 p-1.5 rounded-lg hover:bg-accent/40 text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-3xl font-bold text-foreground">{driver.full_name}</h1>
            <StatusBadge
              status={(driver.status === "inactive" ? "offline" : driver.status) as "active" | "offline" | "suspended"}
              pulse={driver.status === "active"}
            />
          </div>
          <p className="text-muted-foreground mt-0.5 font-mono text-sm">{driver.ic_number}</p>
        </div>
      </div>

      {/* Profile + Score + Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Card */}
        <div className="fleet-card space-y-4">
          <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">{t("profileTitle")}</h2>
          <div className="space-y-3">
            <InfoRow icon={<Phone className="w-4 h-4" />} label={t("profilePhone")} value={driver.phone} />
            {driver.email && <InfoRow icon={<Mail className="w-4 h-4" />} label={t("profileEmail")} value={driver.email} />}
            {driver.license_no && (
              <InfoRow
                icon={<CreditCard className="w-4 h-4" />}
                label={t("profileLicense")}
                value={`${driver.license_no} · exp ${fmtDateOnly(driver.license_expiry)}`}
              />
            )}
            {driver.assigned_plate && (
              <InfoRow
                icon={<Car className="w-4 h-4" />}
                label={t("profileVehicle")}
                value={driver.assigned_plate}
                mono
              />
            )}
            <InfoRow icon={<Calendar className="w-4 h-4" />} label={t("profileJoined")} value={fmtDateOnly(driver.created_at)} />
          </div>
        </div>

        {/* Benchmark Score */}
        <div className="fleet-card flex flex-col items-center justify-center gap-4">
          <div className="relative">
            <ScoreRing score={driver.benchmark_score} label={t("fleetScore")} />
            <div className="absolute top-0 right-0">
              <InfoTooltip text={t("fleetScoreTooltip")} side="right" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-center">
            <div>
              <div className="flex items-center justify-center gap-1">
                <p className="text-xs text-muted-foreground">{t("fuelLimitLabel")}</p>
                <InfoTooltip text={t("fuelLimitTooltip")} />
              </div>
              <p className="font-mono font-semibold text-foreground">{parseFloat(driver.daily_limit_liters).toFixed(0)} L/day</p>
            </div>
            <div>
              <div className="flex items-center justify-center gap-1">
                <p className="text-xs text-muted-foreground">{t("spendLimitLabel")}</p>
                <InfoTooltip text={t("spendLimitTooltip")} />
              </div>
              <p className="font-mono font-semibold text-foreground">{tCommon("currencyCode")} {parseFloat(driver.daily_limit_myr).toFixed(0)}/day</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 justify-center">
            {fuelTypes.map((ft) => (
              <span key={ft} className="text-xs bg-muted/40 border border-border px-2 py-0.5 rounded-full text-muted-foreground font-mono">
                {ft}
              </span>
            ))}
          </div>
        </div>

        {/* Stats */}
        <div className="fleet-card">
          <div className="flex items-center gap-2 mb-4">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">{t("spendingStatsTitle")}</h2>
            <InfoTooltip text={t("spendingStatsTooltip")} />
          </div>
          <div className="space-y-4">
            <StatItem label={t("statTotalSpend")} value={`${tCommon("currencyCode")} ${parseFloat(stats?.total_myr ?? "0").toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} />
            <StatItem label={t("statThisMonth")} value={`${tCommon("currencyCode")} ${parseFloat(stats?.this_month_myr ?? "0").toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} />
            <StatItem label={t("statTotalTransactions")} value={stats?.tx_count ?? "0"} />
            <StatItem label={t("statAvgPerFill")} value={`${tCommon("currencyCode")} ${parseFloat(stats?.avg_myr ?? "0").toFixed(2)}`} />
          </div>
          <div className="mt-4 pt-4 border-t border-border flex items-center gap-2 text-sm">
            <Fuel className="w-4 h-4 text-muted-foreground" />
            <span className="text-muted-foreground">{t("recentTxCount", { count: txns.length })}</span>
          </div>
        </div>
      </div>

      {/* ── Tab Bar ── */}
      <div className="flex gap-1 border-b border-border">
        {(["overview", "vehicles"] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab === "overview" ? <User className="w-3.5 h-3.5" /> : <CarFront className="w-3.5 h-3.5" />}
            {tab === "overview" ? t("tabOverview") : t("tabVehicles")}
            {tab === "vehicles" && assignments.length > 0 && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-primary/20 text-primary">
                {assignments.filter(a => a.is_active).length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ── Assigned Vehicles Tab ── */}
      {activeTab === "vehicles" && (
        <div className="fleet-card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CarFront className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold text-foreground">{t("assignedVehiclesTitle")}</h2>
            </div>
            {isAdmin && (
              <button
                onClick={openAssignModal}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-primary/10 text-primary border border-primary/25 hover:bg-primary/20 transition-colors"
              >
                <Car className="w-3.5 h-3.5" />
                {t("assignVehicleBtn")}
              </button>
            )}
          </div>

          {assignLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map(i => <div key={i} className="h-10 animate-pulse bg-muted/30 rounded" />)}
            </div>
          ) : assignments.length === 0 ? (
            <div className="py-12 text-center">
              <CarFront className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">{t("noVehiclesAssigned")}</p>
              {isAdmin && (
                <button onClick={openAssignModal} className="mt-3 text-xs text-primary hover:underline">
                  {t("assignFirstVehicle")}
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-muted-foreground border-b border-border">
                    <th className="text-left font-medium pb-2 pr-4">{t("colVehicle")}</th>
                    <th className="text-left font-medium pb-2 pr-4">{t("colFuelType")}</th>
                    <th className="text-left font-medium pb-2 pr-4">{t("colRole")}</th>
                    <th className="text-left font-medium pb-2 pr-4">{t("colAssignedFrom")}</th>
                    <th className="text-left font-medium pb-2 pr-4">{t("colAssignedUntil")}</th>
                    <th className="text-left font-medium pb-2 pr-4">{t("colAssignedBy")}</th>
                    <th className="text-left font-medium pb-2 pr-4">{t("colStatus")}</th>
                    {isAdmin && <th className="text-right font-medium pb-2">{t("colActions")}</th>}
                  </tr>
                </thead>
                <tbody>
                  {assignments.map(a => (
                    <tr key={a.id} className="border-b border-border/40 hover:bg-muted/10 transition-colors">
                      <td className="py-3 pr-4">
                        <p className="font-mono font-semibold text-foreground">{a.plate}</p>
                        <p className="text-xs text-muted-foreground">{a.make} {a.model}</p>
                      </td>
                      <td className="py-3 pr-4 text-xs font-mono text-muted-foreground">{a.fuel_type}</td>
                      <td className="py-3 pr-4">
                        <RoleBadge isPrimary={a.is_primary} />
                      </td>
                      <td className="py-3 pr-4 text-xs font-mono text-muted-foreground">
                        {new Date(a.valid_from).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" })}
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        {a.valid_until
                          ? <span className="font-mono text-muted-foreground">{new Date(a.valid_until).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" })}</span>
                          : <span className="text-emerald-400/80">{t("statusIndefinite")}</span>
                        }
                      </td>
                      <td className="py-3 pr-4 text-xs text-muted-foreground">{a.assigned_by_name ?? "—"}</td>
                      <td className="py-3 pr-4">
                        {a.is_active
                          ? <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">{t("statusActive")}</span>
                          : <span className="text-xs px-2 py-0.5 rounded-full bg-muted/30 text-muted-foreground border border-border">{t("statusExpired")}</span>
                        }
                      </td>
                      {isAdmin && (
                        <td className="py-3 text-right">
                          {a.is_active && (
                            <button
                              onClick={() => setRevokeId(a.id)}
                              className="text-xs text-red-400/70 hover:text-red-400 transition-colors"
                            >
                              {t("revoke")}
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Revoke Confirmation ── */}
      {revokeId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <h3 className="font-semibold text-foreground mb-2">{t("revokeTitle")}</h3>
            <p className="text-sm text-muted-foreground mb-6">
              {t("revokeBody")}
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setRevokeId(null)}
                className="px-4 py-2 text-sm rounded-lg border border-border text-muted-foreground hover:text-foreground transition-colors"
              >
                {t("cancel")}
              </button>
              <button
                disabled={saving}
                onClick={async () => {
                  if (!revokeId) return;
                  setSaving(true);
                  await fetch(`/api/fleet/drivers/${id}/assignments/${revokeId}`, { method: "DELETE" });
                  setSaving(false);
                  setRevokeId(null);
                  fetchAssignments();
                }}
                className="px-4 py-2 text-sm rounded-lg bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25 disabled:opacity-50 transition-colors"
              >
                {saving ? t("revoking") : t("revoke")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Assign Vehicle Modal ── */}
      {showAssignModal && (
        <AssignVehicleModal
          driverId={id}
          vehicleOptions={vehicleOptions}
          onClose={() => setShowAssignModal(false)}
          onSaved={() => { setShowAssignModal(false); fetchAssignments(); }}
        />
      )}

      {/* ── Overview Tab ── */}
      {activeTab === "overview" && (
        <div className="fleet-card">
          <div className="flex items-center gap-2 mb-4">
            <h2 className="text-sm font-semibold text-foreground">{t("recentTransactions")}</h2>
            <InfoTooltip text={t("recentTransactionsTooltip")} />
          </div>
          <DataTable
            columns={txCols}
            data={txns}
            loading={false}
            rowKey={(r) => r.id}
            emptyMessage={t("noTransactions")}
          />
        </div>
      )}
    </div>
  );
}

// ── Assign Vehicle Modal ──────────────────────────────────────────────────────

function AssignVehicleModal({
  driverId,
  vehicleOptions,
  onClose,
  onSaved,
}: {
  driverId: string;
  vehicleOptions: VehicleOption[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations("DriverDetail");
  const [vehicleId,  setVehicleId]  = useState("");
  const [isPrimary,  setIsPrimary]  = useState(false);
  const [validFrom,  setValidFrom]  = useState(new Date().toISOString().slice(0, 10));
  const [validUntil, setValidUntil] = useState("");
  const [notes,      setNotes]      = useState("");
  const [saving,     setSaving]     = useState(false);
  const [error,      setError]      = useState("");
  const [search,     setSearch]     = useState("");

  const filtered = vehicleOptions.filter(v =>
    v.plate.toLowerCase().includes(search.toLowerCase()) ||
    `${v.make} ${v.model}`.toLowerCase().includes(search.toLowerCase())
  );

  const save = async () => {
    if (!vehicleId) { setError(t("assignErrorSelectVehicle")); return; }
    setSaving(true);
    setError("");
    const res = await fetch(`/api/fleet/drivers/${driverId}/assignments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vehicleId,
        isPrimary,
        validFrom: new Date(validFrom).toISOString(),
        validUntil: validUntil ? new Date(validUntil).toISOString() : null,
        notes: notes || null,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      const d = await res.json() as { error?: string };
      setError(d.error ?? t("assignErrorFailed"));
      return;
    }
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-card border border-border rounded-2xl w-full max-w-md shadow-2xl flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between p-5 border-b border-border">
          <div className="flex items-center gap-2">
            <Car className="w-4 h-4 text-primary" />
            <h3 className="font-semibold text-foreground">{t("assignVehicleTitle")}</h3>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5 block">{t("assignVehicleLabel")}</label>
            <input
              type="text"
              placeholder={t("assignVehicleSearch")}
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full text-sm bg-background border border-border rounded-lg px-3 py-2 mb-2 focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <div className="max-h-40 overflow-y-auto rounded-lg border border-border divide-y divide-border/50">
              {filtered.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">{t("assignVehicleNoFound")}</p>
              ) : filtered.map(v => (
                <button
                  key={v.id}
                  onClick={() => setVehicleId(v.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-muted/20 transition-colors ${
                    vehicleId === v.id ? "bg-primary/10 text-foreground" : "text-muted-foreground"
                  }`}
                >
                  <div>
                    <p className={`font-mono font-semibold ${vehicleId === v.id ? "text-foreground" : ""}`}>{v.plate}</p>
                    <p className="text-xs">{v.make} {v.model} · {v.fuel_type}</p>
                  </div>
                  {vehicleId === v.id && <span className="text-primary text-xs">✓</span>}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-foreground">{t("assignPrimaryDriver")}</p>
              <p className="text-xs text-muted-foreground">{t("assignPrimaryDriverDesc")}</p>
            </div>
            <button
              onClick={() => setIsPrimary(v => !v)}
              className="relative rounded-full transition-colors"
              style={{ height: 22, width: 40, background: isPrimary ? "hsl(var(--primary))" : "hsl(var(--muted))" }}
            >
              <span
                className="absolute top-0.5 left-0.5 rounded-full bg-white shadow transition-transform"
                style={{ width: 18, height: 18, transform: isPrimary ? "translateX(18px)" : "translateX(0)" }}
              />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5 block">{t("assignValidFrom")}</label>
              <input
                type="date"
                value={validFrom}
                onChange={e => setValidFrom(e.target.value)}
                className="w-full text-sm bg-background border border-border rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5 block">
                {t("assignValidUntil")} <span className="text-muted-foreground/50 normal-case">{t("assignValidUntilHint")}</span>
              </label>
              <input
                type="date"
                value={validUntil}
                onChange={e => setValidUntil(e.target.value)}
                className="w-full text-sm bg-background border border-border rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5 block">{t("assignNotes")}</label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows={2}
              placeholder={t("assignNotesPh")}
              className="w-full text-sm bg-background border border-border rounded-lg px-3 py-2 resize-none focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>

        <div className="flex gap-3 justify-end p-5 border-t border-border">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm rounded-lg border border-border text-muted-foreground hover:text-foreground transition-colors"
          >
            {t("cancel")}
          </button>
          <button
            onClick={save}
            disabled={saving || !vehicleId}
            className="px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {saving ? t("assignSaving") : t("assignBtn")}
          </button>
        </div>
      </div>
    </div>
  );
}

function InfoRow({ icon, label, value, mono }: { icon: React.ReactNode; label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="text-muted-foreground mt-0.5 flex-shrink-0">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={`text-sm text-foreground ${mono ? "font-mono" : ""} truncate`}>{value}</p>
      </div>
    </div>
  );
}

function StatItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-baseline">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="font-mono font-semibold text-foreground text-sm">{value}</span>
    </div>
  );
}
