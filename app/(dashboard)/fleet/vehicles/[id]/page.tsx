"use client";

import { use, useEffect, useRef, useMemo, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import {
  ArrowLeft, Car, Gauge, Fuel, User, Calendar, MapPin,
  AlertTriangle, ChevronDown, ChevronUp, ShieldAlert,
  Users, UserPlus, X, Nfc, CheckCircle, Trash2,
} from "lucide-react";
import {
  LineChart, Line, AreaChart, Area, ComposedChart, Bar, ReferenceLine,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Cell, ReferenceArea,
} from "recharts";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { DataTable, type Column } from "@/components/shared/DataTable";
import { InfoTooltip } from "@/components/shared/InfoTooltip";
import { RoleBadge } from "@/components/shared/RoleBadge";

// ── Types ────────────────────────────────────────────────────────────────────

interface Vehicle {
  id: string; plate: string; make: string; model: string; year: number;
  fuel_type: string; status: string; odometer_km: string; fuel_level_pct: number | null;
  tank_capacity_l: number; last_lat: string | null; last_lng: string | null;
  last_gps_at: string | null; driver_id: string | null; driver_name: string | null;
  driver_status: string | null; driver_phone: string | null; created_at: string;
  has_fuel_sensor: boolean;
}

interface Transaction {
  id: string; fueled_at: string; driver_name: string | null; station_name: string | null;
  fuel_type: string; liters: string; unit_price_myr: string; total_myr: string;
  odometer_km: string | null; subsidy_eligible: boolean; is_anomaly: boolean;
  anomaly_reason: string | null; payment_method: string;
}

interface SeriesPoint {
  date: string; odometer: number; liters: number; efficiency: number | null;
  odoKm: number | null; gpsKm: number | null; gpsDeltaPct: number | null;
}

interface SensorReading {
  ts: string; volume_l: number; temp_c: number; height_mm: number; state: string;
}

interface SensorEvent {
  ts: string; type: "refill" | "drain" | "unrecorded_refill" | "unrecorded_refill_at_station"; delta_l: number; suspicious: boolean;
  ai_suggestion?: string;
  near_station?: { name: string; distance_m: number };
}

interface FuelCycle {
  fueled_at: string; liters_filled: number; km_driven: number | null;
  efficiency_kmpl: number | null; is_anomaly: boolean; anomaly_reason: string | null;
  station_name: string | null; expected_liters: number | null; discrepancy_pct: number | null;
}

interface VehicleAlert {
  severity: "high" | "medium" | "low";
  type: string; title: string; detail: string;
  possible_causes: string[]; suggested_action: string; detected_at: string;
}

interface Assignment {
  id: string;
  driver_id: string;
  full_name: string;
  ic_number: string;
  phone: string;
  driver_status: string;
  is_primary: boolean;
  valid_from: string;
  valid_until: string | null;
  assigned_by_name: string | null;
  notes: string | null;
  created_at: string;
  is_active: boolean;
}

interface DriverOption {
  id: string;
  full_name: string;
  ic_number: string;
  phone: string;
  status: string;
}

interface Sticker {
  id: string;
  nfc_number: string;
  vehicle_id: string;
  status: "registered" | "active" | "destroyed";
  registered_by_name: string | null;
  registered_at: string;
  activated_at: string | null;
  destroyed_at: string | null;
  destroy_reason: string | null;
  notes: string | null;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-MY", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function fmtDateShort(iso: string) {
  return new Date(iso).toLocaleDateString("en-MY", { month: "short", day: "numeric" });
}

function FuelBar({ pct }: { pct: number | null }) {
  const p = pct ?? 0;
  const color = p > 50 ? "#10B981" : p > 20 ? "#F59E0B" : "#EF4444";
  return (
    <div className="flex items-center gap-3">
      <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${p}%`, background: color }} />
      </div>
      <span className="text-sm font-mono font-bold" style={{ color }}>{p}%</span>
    </div>
  );
}

const SEVERITY_CONFIG = {
  high:   { border: "border-red-500/40",    bg: "bg-red-500/10",    badge: "bg-red-500/20 text-red-300",    dot: "bg-red-400" },
  medium: { border: "border-amber-500/40",  bg: "bg-amber-500/10",  badge: "bg-amber-500/20 text-amber-300",  dot: "bg-amber-400" },
  low:    { border: "border-[rgba(76,132,255,0.40)]",   bg: "bg-[rgba(76,132,255,0.10)]",   badge: "bg-[rgba(76,132,255,0.20)] text-[var(--dae-blue-200)]",   dot: "bg-[var(--dae-blue-400)]" },
};

// ── Alert Card ───────────────────────────────────────────────────────────────

function AlertCard({ alert }: { alert: VehicleAlert }) {
  const [expanded, setExpanded] = useState(false);
  const t = useTranslations("VehicleDetail");
  const cfg = SEVERITY_CONFIG[alert.severity];
  return (
    <div className={`rounded-xl border ${cfg.border} ${cfg.bg} p-4`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <span className={`mt-0.5 w-2 h-2 rounded-full flex-shrink-0 ${cfg.dot}`} />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-xs font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full ${cfg.badge}`}>
                {alert.severity === "high" ? t("severityHigh") : alert.severity === "medium" ? t("severityMedium") : t("severityLow")}
              </span>
              <p className="text-sm font-semibold text-foreground">{alert.title}</p>
            </div>
            <p className="text-xs text-muted-foreground mt-1">{alert.detail}</p>
          </div>
        </div>
        <button
          onClick={() => setExpanded(v => !v)}
          className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
        >
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {expanded && (
        <div className="mt-4 pl-5 space-y-3">
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">{t("possibleCauses")}</p>
            <ul className="space-y-1">
              {alert.possible_causes.map((c, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-muted-foreground">
                  <span className="mt-1 w-1.5 h-1.5 rounded-full bg-muted-foreground/40 flex-shrink-0" />
                  {c}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">{t("suggestedAction")}</p>
            <p className="text-xs text-foreground leading-relaxed">{alert.suggested_action}</p>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function VehicleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "FLEET_ADMIN";
  const t = useTranslations("VehicleDetail");

  const [vehicle,        setVehicle]        = useState<Vehicle | null>(null);
  const [txns,           setTxns]           = useState<Transaction[]>([]);
  const [series,         setSeries]         = useState<SeriesPoint[]>([]);
  const [fuelCycles,     setFuelCycles]     = useState<FuelCycle[]>([]);
  const [vehicleAlerts,  setVehicleAlerts]  = useState<VehicleAlert[]>([]);
  const [avgEfficiency,  setAvgEfficiency]  = useState<number | null>(null);
  const [sensorReadings, setSensorReadings] = useState<SensorReading[]>([]);
  const [sensorEvents,   setSensorEvents]   = useState<SensorEvent[]>([]);
  const [loading,        setLoading]        = useState(true);
  const [notFound,       setNotFound]       = useState(false);
  const [drainTooltip,   setDrainTooltip]   = useState<{ event: SensorEvent; x: number; y: number } | null>(null);
  const [hoverTooltip,   setHoverTooltip]   = useState<{ event: SensorEvent; x: number; y: number } | null>(null);
  const sensorChartRef = useRef<HTMLDivElement>(null);

  // ── Assignments tab state ─────────────────────────────────────────────────
  const [activeTab,       setActiveTab]       = useState<"overview" | "drivers" | "nfc">("overview");
  const [assignments,     setAssignments]     = useState<Assignment[]>([]);
  const [assignLoading,   setAssignLoading]   = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [driverOptions,   setDriverOptions]   = useState<DriverOption[]>([]);
  const [revokeId,        setRevokeId]        = useState<string | null>(null);
  const [revokeDriverId,  setRevokeDriverId]  = useState<string | null>(null);
  const [saving,          setSaving]          = useState(false);

  // ── NFC Sticker tab state ─────────────────────────────────────────────────
  const [sticker,           setSticker]           = useState<Sticker | null>(null);
  const [stickerHistory,    setStickerHistory]    = useState<Sticker[]>([]);
  const [stickerLoading,    setStickerLoading]    = useState(false);
  const [stickerLoaded,     setStickerLoaded]     = useState(false);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showDestroyModal,  setShowDestroyModal]  = useState(false);

  const fetchSticker = useCallback(() => {
    setStickerLoading(true);
    fetch(`/api/fleet/vehicles/${id}/sticker`)
      .then(r => r.json())
      .then(d => { setSticker(d.sticker ?? null); setStickerHistory(d.history ?? []); })
      .finally(() => { setStickerLoading(false); setStickerLoaded(true); });
  }, [id]);

  useEffect(() => {
    if (activeTab === "nfc" && !stickerLoaded && !stickerLoading) {
      fetchSticker();
    }
  }, [activeTab, stickerLoaded, stickerLoading, fetchSticker]);

  const fetchAssignments = useCallback(() => {
    setAssignLoading(true);
    fetch(`/api/fleet/vehicles/${id}/assignments`)
      .then(r => r.json())
      .then(d => setAssignments(d.assignments ?? []))
      .finally(() => setAssignLoading(false));
  }, [id]);

  useEffect(() => {
    if (activeTab === "drivers" && assignments.length === 0) fetchAssignments();
  }, [activeTab, assignments.length, fetchAssignments]);

  const openAssignModal = () => {
    fetch(`/api/fleet/drivers`)
      .then(r => r.json())
      .then(d => setDriverOptions(d.drivers ?? []));
    setShowAssignModal(true);
  };

  // ── Chart zoom + pan state ────────────────────────────────────────────────
  const [zoomLeft,   setZoomLeft]   = useState<string | null>(null);
  const [zoomRight,  setZoomRight]  = useState<string | null>(null);
  const [isZooming,  setIsZooming]  = useState(false);
  const [zoomDomain, setZoomDomain] = useState<[string, string] | null>(null);
  const [isPanning,  setIsPanning]  = useState(false);
  const panStartXRef     = useRef<number | null>(null);
  const panStartDomainRef = useRef<[string, string] | null>(null);

  useEffect(() => {
    fetch(`/api/fleet/vehicles/${id}`)
      .then((r) => {
        if (r.status === 404) { setNotFound(true); return null; }
        return r.json();
      })
      .then((d) => {
        if (!d) return;
        setVehicle(d.vehicle);
        setTxns(d.transactions);
        setSeries(d.efficiencySeries);
        setFuelCycles(d.fuelCycles ?? []);
        setVehicleAlerts(d.vehicleAlerts ?? []);
        setAvgEfficiency(d.avgEfficiency ?? null);
        setSensorReadings(d.sensorReadings ?? []);
        setSensorEvents(d.sensorEvents ?? []);
      })
      .finally(() => setLoading(false));
  }, [id]);

  // Escape key resets chart zoom — clears refs synchronously so the pan
  // mousemove listener can't re-apply the old domain before React's cleanup runs.
  useEffect(() => {
    if (!zoomDomain) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Null the refs immediately (synchronous) before any async state updates
      panStartXRef.current      = null;
      panStartDomainRef.current = null;
      setIsPanning(false);
      setIsZooming(false);
      setZoomLeft(null);
      setZoomRight(null);
      setZoomDomain(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [zoomDomain]);

  // Pan: document-level move + up listeners active only while dragging inside a zoomed chart
  useEffect(() => {
    if (!isPanning) return;
    const onMove = (e: MouseEvent) => {
      if (panStartXRef.current === null || !panStartDomainRef.current || !sensorChartRef.current) return;
      const containerWidth = sensorChartRef.current.getBoundingClientRect().width;
      const plotWidth = Math.max(containerWidth - 76, 1); // subtract left axis(36) + right axis(32) + right margin(8)
      const pixelDelta = e.clientX - panStartXRef.current;
      const [fromMs, toMs] = panStartDomainRef.current.map(d => new Date(d).getTime()) as [number, number];
      const domainMs = toMs - fromMs;
      const timeDelta = Math.round((pixelDelta / plotWidth) * domainMs);
      // Clamp to full data range
      const fullFrom = sensorReadings.length > 0 ? new Date(sensorReadings[0].ts).getTime() : fromMs;
      const fullTo   = sensorReadings.length > 0 ? new Date(sensorReadings[sensorReadings.length - 1].ts).getTime() : toMs;
      let newFrom = fromMs - timeDelta;
      let newTo   = toMs   - timeDelta;
      if (newFrom < fullFrom) { newTo += fullFrom - newFrom; newFrom = fullFrom; }
      if (newTo   > fullTo)   { newFrom -= newTo - fullTo;   newTo   = fullTo;   }
      newFrom = Math.max(newFrom, fullFrom);
      newTo   = Math.min(newTo,   fullTo);
      setZoomDomain([new Date(newFrom).toISOString(), new Date(newTo).toISOString()]);
    };
    const onUp = () => {
      setIsPanning(false);
      panStartXRef.current = null;
      panStartDomainRef.current = null;
    };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup",   onUp);
    return () => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup",   onUp);
    };
  }, [isPanning, sensorReadings]);

  // Close full detail panel on Esc
  useEffect(() => {
    if (!drainTooltip) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setDrainTooltip(null); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drainTooltip]);

  const txCols: Column<Transaction>[] = [
    {
      key: "fueled_at", header: t("colTxDate"), sortable: true,
      render: (r) => <span className="font-mono text-xs">{fmtDate(r.fueled_at)}</span>,
    },
    {
      key: "station_name", header: t("colTxStation"),
      render: (r) => <span className="text-sm">{r.station_name ?? "—"}</span>,
    },
    {
      key: "driver_name", header: t("colTxDriver"),
      render: (r) => <span className="text-sm">{r.driver_name ?? "—"}</span>,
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
          <p className="font-mono font-medium text-foreground">MYR {parseFloat(r.total_myr).toFixed(2)}</p>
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

  // Build chart data with null sentinels at session boundaries so Recharts breaks
  // the line/area when the vehicle engine is off (gap > 45 min between readings).
  // Must be declared before any early returns to satisfy Rules of Hooks.
  const sensorChartData = useMemo(() => {
    type ChartPoint = { ts: string; volume_l: number | null; temp_c: number | null; event?: SensorEvent };
    const eventMap = new Map(sensorEvents.map(e => [e.ts, e]));
    const result: ChartPoint[] = [];
    const fromMs = zoomDomain ? new Date(zoomDomain[0]).getTime() : -Infinity;
    const toMs   = zoomDomain ? new Date(zoomDomain[1]).getTime() : Infinity;
    for (let i = 0; i < sensorReadings.length; i++) {
      const tsMs = new Date(sensorReadings[i].ts).getTime();
      if (tsMs < fromMs || tsMs > toMs) continue;
      if (i > 0) {
        const prevMs = new Date(sensorReadings[i - 1].ts).getTime();
        const gapMs  = tsMs - prevMs;
        if (gapMs > 45 * 60_000 && prevMs >= fromMs) {
          result.push({ ts: new Date(prevMs + 1000).toISOString(), volume_l: null, temp_c: null });
        }
      }
      result.push({
        ts: sensorReadings[i].ts,
        volume_l: sensorReadings[i].volume_l,
        temp_c: sensorReadings[i].temp_c,
        event: eventMap.get(sensorReadings[i].ts),
      });
    }
    return result;
  }, [sensorReadings, zoomDomain, sensorEvents]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-32 animate-pulse bg-muted rounded" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => <div key={i} className="fleet-card h-40 animate-pulse bg-muted/30" />)}
        </div>
      </div>
    );
  }

  if (notFound || !vehicle) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-4">
        <Car className="w-12 h-12 text-muted-foreground" />
        <p className="text-muted-foreground">{t("notFound")}</p>
        <button onClick={() => router.back()} className="text-sm text-primary hover:underline">{t("goBack")}</button>
      </div>
    );
  }

  const efficiencyData = series.filter((s) => s.efficiency !== null);
  const odometerData   = series.filter((s) => s.odometer > 0);

  const fillChartData = fuelCycles
    .filter(c => c.km_driven !== null && c.liters_filled > 0)
    .slice(-10)
    .map(c => ({
      label: fmtDateShort(c.fueled_at),
      actual: c.liters_filled,
      expected: c.expected_liters ?? undefined,
      efficiency: c.efficiency_kmpl ?? undefined,
      is_anomaly: c.is_anomaly,
      discrepancy_pct: c.discrepancy_pct,
    }));

  const highAlerts   = vehicleAlerts.filter(a => a.severity === "high");
  const medAlerts    = vehicleAlerts.filter(a => a.severity === "medium");
  const lowAlerts    = vehicleAlerts.filter(a => a.severity === "low");
  const sortedAlerts = [...highAlerts, ...medAlerts, ...lowAlerts];

  const validEfficiencies = fuelCycles.filter(c => c.efficiency_kmpl !== null && !c.is_anomaly).map(c => c.efficiency_kmpl!);
  const minEff = validEfficiencies.length ? Math.min(...validEfficiencies) : null;
  const maxEff = validEfficiencies.length ? Math.max(...validEfficiencies) : null;

  return (
    <div className="space-y-6">

      {/* ── Back + Header ── */}
      <div className="flex items-start gap-4">
        <button
          onClick={() => router.back()}
          className="mt-1 p-1.5 rounded-lg hover:bg-accent/40 text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold font-mono text-foreground">{vehicle.plate}</h1>
            <StatusBadge
              status={vehicle.status as "active" | "idle" | "maintenance" | "offline"}
              pulse={vehicle.status === "active"}
            />
            {sortedAlerts.length > 0 && (
              <span className="flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-red-500/15 text-red-300 border border-red-500/30">
                <AlertTriangle className="w-3 h-3" />
                {t("alertsCount", { count: sortedAlerts.length })}
              </span>
            )}
          </div>
          <p className="text-muted-foreground mt-0.5">{vehicle.year} {vehicle.make} {vehicle.model} · {vehicle.fuel_type}</p>
        </div>
      </div>

      {/* ── Info Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="fleet-card">
          <div className="flex items-center gap-2 text-muted-foreground mb-3">
            <Gauge className="w-4 h-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">{t("cardOdometer")}</span>
            <InfoTooltip text={t("cardOdometerTooltip")} />
          </div>
          <p className="text-2xl font-mono font-bold text-foreground">
            {parseFloat(vehicle.odometer_km).toLocaleString()}
          </p>
          <p className="text-xs text-muted-foreground mt-0.5">{t("cardOdometerUnit")}</p>
        </div>

        <div className="fleet-card">
          <div className="flex items-center gap-2 text-muted-foreground mb-3">
            <Fuel className="w-4 h-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">{t("cardFuelLevel")}</span>
            <InfoTooltip text={t("cardFuelLevelTooltip")} />
          </div>
          <FuelBar pct={vehicle.fuel_level_pct} />
          {(() => {
            // Sensor vehicles: use last sensor reading for volume; others: estimate from tank capacity
            const lastSensorVol = sensorReadings.length > 0
              ? sensorReadings[sensorReadings.length - 1].volume_l
              : null;
            const pct = vehicle.fuel_level_pct;
            const estVol = pct != null
              ? Math.round(vehicle.tank_capacity_l * pct / 100)
              : null;
            const displayVol = lastSensorVol != null
              ? Math.round(lastSensorVol)
              : estVol;
            const label = lastSensorVol != null ? t("cardFuelSensor") : t("cardFuelEst");
            return displayVol != null ? (
              <p className="text-xs text-muted-foreground mt-1.5">
                <span className="font-mono font-semibold text-foreground">{displayVol} L</span>
                <span className="ml-1">({label} · {vehicle.tank_capacity_l} L tank)</span>
              </p>
            ) : null;
          })()}
        </div>

        <div className="fleet-card">
          <div className="flex items-center gap-2 text-muted-foreground mb-3">
            <User className="w-4 h-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">{t("cardDriver")}</span>
          </div>
          {vehicle.driver_name ? (
            <>
              <p className="font-semibold text-foreground">{vehicle.driver_name}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{vehicle.driver_phone ?? ""}</p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground italic">{t("cardDriverUnassigned")}</p>
          )}
        </div>

        <div className="fleet-card">
          <div className="flex items-center gap-2 text-muted-foreground mb-3">
            <Calendar className="w-4 h-4" />
            <span className="text-xs font-semibold uppercase tracking-wide">{t("cardRegistered")}</span>
          </div>
          <p className="text-sm text-foreground">{fmtDate(vehicle.created_at)}</p>
          {vehicle.last_gps_at && (
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
              <MapPin className="w-3 h-3" /> GPS {fmtDate(vehicle.last_gps_at)}
            </p>
          )}
        </div>
      </div>

      {/* ── Tab Bar ── */}
      <div className="flex gap-1 border-b border-border">
        {(["overview", "drivers", "nfc"] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab === "overview" && <Gauge className="w-3.5 h-3.5" />}
            {tab === "drivers"  && <Users className="w-3.5 h-3.5" />}
            {tab === "nfc"      && <Nfc   className="w-3.5 h-3.5" />}
            {tab === "overview" ? t("tabOverview") : tab === "drivers" ? t("tabDrivers") : t("tabNfc")}
            {tab === "drivers" && assignments.length > 0 && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-primary/20 text-primary">
                {assignments.filter(a => a.is_active).length}
              </span>
            )}
            {tab === "nfc" && sticker?.status === "active" && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400">
                ●
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ── Assigned Drivers Tab ── */}
      {activeTab === "drivers" && (
        <div className="fleet-card">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold text-foreground">{t("driversTabTitle")}</h2>
            </div>
            {isAdmin && (
              <button
                onClick={openAssignModal}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-primary/10 text-primary border border-primary/25 hover:bg-primary/20 transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {t("assignDriver")}
              </button>
            )}
          </div>

          {assignLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map(i => <div key={i} className="h-10 animate-pulse bg-muted/30 rounded" />)}
            </div>
          ) : assignments.length === 0 ? (
            <div className="py-12 text-center">
              <Users className="w-8 h-8 text-muted-foreground/40 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">{t("noDriversAssigned")}</p>
              {isAdmin && (
                <button onClick={openAssignModal} className="mt-3 text-xs text-primary hover:underline">
                  {t("assignFirstDriver")}
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-muted-foreground border-b border-border">
                    <th className="text-left font-medium pb-2 pr-4">{t("colDriver")}</th>
                    <th className="text-left font-medium pb-2 pr-4">{t("colEmployeeId")}</th>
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
                        <p className="font-medium text-foreground">{a.full_name}</p>
                        <p className="text-xs text-muted-foreground">{a.phone}</p>
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs text-muted-foreground">{a.ic_number}</td>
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
                              onClick={() => { setRevokeId(a.id); setRevokeDriverId(a.driver_id); }}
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

      {/* ── NFC Sticker Tab ── */}
      {activeTab === "nfc" && (
        <div className="fleet-card">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <Nfc className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-sm font-semibold text-foreground">{t("nfcTabTitle")}</h2>
            </div>
            {isAdmin && (
              <div className="flex gap-2">
                {(!sticker || sticker.status === "destroyed") && (
                  <button
                    onClick={() => setShowRegisterModal(true)}
                    className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-primary/10 text-primary border border-primary/25 hover:bg-primary/20 transition-colors"
                  >
                    <Nfc className="w-3.5 h-3.5" />
                    {t("registerNewSticker")}
                  </button>
                )}
                {sticker?.status === "registered" && (
                  <>
                    <button
                      onClick={async () => {
                        const res = await fetch(`/api/fleet/vehicles/${id}/sticker/activate`, { method: "POST" });
                        if (res.ok) setStickerLoaded(false);
                      }}
                      className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 hover:bg-emerald-500/20 transition-colors"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      {t("confirmDeployment")}
                    </button>
                    <button
                      onClick={async () => {
                        if (!confirm("Cancel this sticker registration? The sticker record will be removed.")) return;
                        await fetch(`/api/fleet/vehicles/${id}/sticker`, { method: "DELETE" });
                        setStickerLoaded(false);
                      }}
                      className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-muted/40 text-muted-foreground border border-border hover:text-foreground transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                      {t("cancelRegistration")}
                    </button>
                  </>
                )}
                {sticker?.status === "active" && (
                  <button
                    onClick={() => setShowDestroyModal(true)}
                    className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 border border-red-500/25 hover:bg-red-500/20 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t("reportDestroyed")}
                  </button>
                )}
              </div>
            )}
          </div>

          {stickerLoading ? (
            <div className="space-y-3">
              {[1,2,3].map(i => <div key={i} className="h-8 animate-pulse bg-muted/30 rounded" />)}
            </div>
          ) : (
            <>
              {/* Current sticker status */}
              <div className="rounded-xl border border-border bg-muted/10 p-4 mb-5">
                {!sticker ? (
                  <div className="flex items-center gap-3">
                    <span className="text-xs px-2.5 py-1 rounded-full bg-muted/40 text-muted-foreground border border-border">
                      {t("nfcNotRegistered")}
                    </span>
                    <p className="text-sm text-muted-foreground">{t("nfcNotLinked")}</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">{t("nfcLabelStatus")}</p>
                      {sticker.status === "active"     && <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">{t("nfcStatusActive")}</span>}
                      {sticker.status === "registered" && <span className="text-xs px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/25">{t("nfcStatusPending")}</span>}
                      {sticker.status === "destroyed"  && <span className="text-xs px-2.5 py-1 rounded-full bg-red-500/15 text-red-400 border border-red-500/25">{t("nfcStatusDestroyed")}</span>}
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">{t("nfcLabelTagId")}</p>
                      <p className="text-sm font-mono text-foreground">
                        {sticker.status === "active"
                          ? `NFC-****-${sticker.nfc_number.slice(-4).toUpperCase()}`
                          : sticker.nfc_number}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">{t("nfcLabelRegistered")}</p>
                      <p className="text-sm text-foreground">{fmtDate(sticker.registered_at)}</p>
                      {sticker.registered_by_name && (
                        <p className="text-xs text-muted-foreground">{t("nfcLabelRegisteredBy", { name: sticker.registered_by_name })}</p>
                      )}
                    </div>
                    {sticker.activated_at && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">{t("nfcLabelActivated")}</p>
                        <p className="text-sm text-foreground">{fmtDate(sticker.activated_at)}</p>
                      </div>
                    )}
                    {sticker.destroyed_at && (
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">{t("nfcLabelDestroyed")}</p>
                        <p className="text-sm text-foreground">{fmtDate(sticker.destroyed_at)}</p>
                        {sticker.destroy_reason && (
                          <p className="text-xs text-muted-foreground capitalize">{sticker.destroy_reason}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* History table */}
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">{t("stickerHistoryTitle")}</p>
                {stickerHistory.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">{t("stickerHistoryEmpty")}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-xs text-muted-foreground border-b border-border">
                          <th className="text-left font-medium pb-2 pr-4">{t("colTagId")}</th>
                          <th className="text-left font-medium pb-2 pr-4">{t("colStatus")}</th>
                          <th className="text-left font-medium pb-2 pr-4">{t("colRegistered")}</th>
                          <th className="text-left font-medium pb-2 pr-4">{t("colActivated")}</th>
                          <th className="text-left font-medium pb-2 pr-4">{t("colDestroyed")}</th>
                          <th className="text-left font-medium pb-2">{t("colReason")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stickerHistory.map(s => (
                          <tr key={s.id} className="border-b border-border/40 hover:bg-muted/10 transition-colors">
                            <td className="py-2.5 pr-4 font-mono text-xs text-foreground">{s.nfc_number}</td>
                            <td className="py-2.5 pr-4">
                              {s.status === "active"     && <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">{t("stickerStatusActive")}</span>}
                              {s.status === "registered" && <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">{t("stickerStatusPending")}</span>}
                              {s.status === "destroyed"  && <span className="text-xs px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20">{t("stickerStatusDestroyed")}</span>}
                            </td>
                            <td className="py-2.5 pr-4 text-xs text-muted-foreground font-mono">{fmtDate(s.registered_at)}</td>
                            <td className="py-2.5 pr-4 text-xs text-muted-foreground font-mono">{fmtDate(s.activated_at)}</td>
                            <td className="py-2.5 pr-4 text-xs text-muted-foreground font-mono">{fmtDate(s.destroyed_at)}</td>
                            <td className="py-2.5 text-xs text-muted-foreground capitalize">{s.destroy_reason ?? "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* ── Revoke Confirmation Dialog ── */}
      {revokeId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-card border border-border rounded-2xl p-6 w-full max-w-sm shadow-2xl">
            <h3 className="font-semibold text-foreground mb-2">{t("revokeTitle")}</h3>
            <p className="text-sm text-muted-foreground mb-6">
              {t("revokeBody")}
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => { setRevokeId(null); setRevokeDriverId(null); }}
                className="px-4 py-2 text-sm rounded-lg border border-border text-muted-foreground hover:text-foreground transition-colors"
              >
                {t("cancel")}
              </button>
              <button
                disabled={saving}
                onClick={async () => {
                  if (!revokeId || !revokeDriverId) return;
                  setSaving(true);
                  await fetch(`/api/fleet/drivers/${revokeDriverId}/assignments/${revokeId}`, { method: "DELETE" });
                  setSaving(false);
                  setRevokeId(null);
                  setRevokeDriverId(null);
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

      {/* ── Assign Driver Modal ── */}
      {showAssignModal && (
        <AssignDriverModal
          vehicleId={id}
          driverOptions={driverOptions}
          onClose={() => setShowAssignModal(false)}
          onSaved={() => { setShowAssignModal(false); fetchAssignments(); }}
        />
      )}

      {/* ── Register Sticker Modal ── */}
      {showRegisterModal && (
        <RegisterStickerModal
          vehicleId={id}
          onClose={() => setShowRegisterModal(false)}
          onSaved={() => { setShowRegisterModal(false); setStickerLoaded(false); }}
        />
      )}

      {/* ── Destroy Sticker Modal ── */}
      {showDestroyModal && vehicle && (
        <DestroyStickerModal
          vehicleId={id}
          vehiclePlate={vehicle.plate}
          onClose={() => setShowDestroyModal(false)}
          onSaved={() => { setShowDestroyModal(false); setStickerLoaded(false); }}
        />
      )}

      {/* ── Overview Tab Content ── */}
      {activeTab === "overview" && <>

      {/* ── Anomaly Intelligence (shown first when alerts exist) ── */}
      {sortedAlerts.length > 0 && (
        <div className="fleet-card border-red-500/20">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            <h2 className="text-sm font-semibold text-foreground">{t("anomalyIntelligence")}</h2>
            <InfoTooltip text={t("anomalyIntelligenceTooltip")} />
            <span className="ml-auto text-xs text-muted-foreground">
              {highAlerts.length > 0 && <span className="text-red-400 font-medium">{t("anomalyHigh", { count: highAlerts.length })} </span>}
              {medAlerts.length > 0 && <span className="text-amber-400 font-medium">{t("anomalyMedium", { count: medAlerts.length })} </span>}
              {lowAlerts.length > 0 && <span className="text-[var(--dae-blue-400)] font-medium">{t("anomalyLow", { count: lowAlerts.length })}</span>}
            </span>
          </div>
          <div className="space-y-3">
            {sortedAlerts.map((alert, i) => (
              <AlertCard key={i} alert={alert} />
            ))}
          </div>
        </div>
      )}

      {/* ── Efficiency + Odometer charts ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Fuel Efficiency Trend (enhanced with avg line + anomaly dots) */}
        <div className="fleet-card">
          <div className="flex items-center gap-2 mb-4">
            <h2 className="text-sm font-semibold text-foreground">{t("fuelEfficiencyTitle")}</h2>
            <InfoTooltip text={t("fuelEfficiencyTooltip")} />
          </div>
          {efficiencyData.length < 2 ? (
            <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">{t("notEnoughData")}</div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={efficiencyData} margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="date"
                  tickFormatter={fmtDateShort}
                  tick={{ fontSize: 10, fill: "#9CA3AF" }}
                />
                <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} width={32} />
                {avgEfficiency && (
                  <ReferenceLine
                    y={avgEfficiency}
                    stroke="#6B7280"
                    strokeDasharray="4 4"
                    label={{ value: `avg ${avgEfficiency}`, position: "insideTopRight", fontSize: 10, fill: "#9CA3AF" }}
                  />
                )}
                {maxEff && (
                  <ReferenceLine
                    y={maxEff}
                    stroke="#10B981"
                    strokeDasharray="3 3"
                    strokeOpacity={0.6}
                    label={{ value: `best ${maxEff.toFixed(1)}`, position: "insideTopRight", fontSize: 9, fill: "#10B981" }}
                  />
                )}
                {minEff && (
                  <ReferenceLine
                    y={minEff}
                    stroke="#EF4444"
                    strokeDasharray="3 3"
                    strokeOpacity={0.6}
                    label={{ value: `worst ${minEff.toFixed(1)}`, position: "insideBottomRight", fontSize: 9, fill: "#EF4444" }}
                  />
                )}
                <Tooltip
                  contentStyle={{ background: "#0F172A", border: "1px solid #334155", borderRadius: 8, color: "#F1F5F9" }}
                  labelFormatter={(v) => fmtDate(v as string)}
                  formatter={(v) => v != null ? [`${v} km/L`, "Efficiency"] : ["—", "Efficiency"]}
                />
                <Line
                  type="monotone" dataKey="efficiency" stroke="#3B82F6"
                  strokeWidth={2}
                  dot={(props) => {
                    const { cx, cy, payload } = props as { cx: number; cy: number; payload: SeriesPoint };
                    const cycle = fuelCycles.find(c => c.fueled_at === payload.date);
                    const isAnomaly = cycle?.is_anomaly;
                    return (
                      <circle
                        key={`dot-${cx}-${cy}`}
                        cx={cx} cy={cy} r={isAnomaly ? 5 : 3}
                        fill={isAnomaly ? "#EF4444" : "#3B82F6"}
                        stroke={isAnomaly ? "#EF4444" : "#3B82F6"}
                        strokeWidth={1}
                      />
                    );
                  }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          )}
          {avgEfficiency && minEff && maxEff && (
            <div className="flex gap-4 mt-3 pt-3 border-t border-border/50 text-xs text-muted-foreground">
              <span>{t("effAvg")} <span className="text-foreground font-mono font-medium">{avgEfficiency} km/L</span></span>
              <span>{t("effBest")} <span className="text-emerald-400 font-mono font-medium">{maxEff.toFixed(1)}</span></span>
              <span>{t("effWorst")} <span className="text-red-400 font-mono font-medium">{minEff.toFixed(1)}</span></span>
            </div>
          )}
        </div>

        {/* GPS vs Odometer Verification */}
        <div className="fleet-card">
          <div className="flex items-center gap-2 mb-1">
            <h2 className="text-sm font-semibold text-foreground">{t("gpsOdoTitle")}</h2>
            <InfoTooltip text={t("gpsOdoTooltip")} />
          </div>
          <p className="text-xs text-muted-foreground mb-3">{t("gpsOdoSubtitle")}</p>
          {(() => {
            const verifyData = efficiencyData
              .filter(s => s.odoKm !== null && s.gpsKm !== null)
              .slice(-12)
              .map(s => ({
                label: fmtDateShort(s.date),
                odo_km: s.odoKm,
                gps_km: s.gpsKm,
                delta_pct: s.gpsDeltaPct,
                flagged: s.gpsDeltaPct !== null && Math.abs(s.gpsDeltaPct) > 10,
              }));
            if (verifyData.length < 2) {
              return <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">{t("notEnoughData")}</div>;
            }
            return (
              <>
                <ResponsiveContainer width="100%" height={200}>
                  <ComposedChart data={verifyData} margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
                    <YAxis
                      yAxisId="km"
                      tick={{ fontSize: 10, fill: "#9CA3AF" }}
                      axisLine={false} tickLine={false} width={40}
                      label={{ value: "km", angle: -90, position: "insideLeft", fontSize: 10, fill: "#9CA3AF", dy: 10 }}
                    />
                    <YAxis
                      yAxisId="pct"
                      orientation="right"
                      tick={{ fontSize: 10, fill: "#9CA3AF" }}
                      axisLine={false} tickLine={false} width={36}
                      tickFormatter={(v) => `${v > 0 ? "+" : ""}${v}%`}
                      domain={[-40, 40]}
                      label={{ value: "Δ%", angle: 90, position: "insideRight", fontSize: 10, fill: "#9CA3AF", dy: -10 }}
                    />
                    <Tooltip
                      contentStyle={{ background: "#0F172A", border: "1px solid #334155", borderRadius: 8, fontSize: 12, color: "#F1F5F9" }}
                      labelStyle={{ color: "#94A3B8", marginBottom: 4 }}
                      itemStyle={{ color: "#F1F5F9" }}
                      formatter={(value, name) => {
                        if (name === "Odo km")   return [`${value} km`, "Odometer-derived"];
                        if (name === "GPS km")   return [`${value} km`, "GPS-derived"];
                        if (name === "GPS Δ%")   return [`${Number(value) > 0 ? "+" : ""}${value}%`, "GPS vs Odo gap"];
                        return [value, name];
                      }}
                    />
                    <ReferenceLine yAxisId="pct" y={0}   stroke="#6B7280" strokeWidth={1} />
                    <ReferenceLine yAxisId="pct" y={10}  stroke="#F59E0B" strokeDasharray="3 3" strokeWidth={1} />
                    <ReferenceLine yAxisId="pct" y={-10} stroke="#F59E0B" strokeDasharray="3 3" strokeWidth={1} />
                    <Bar yAxisId="km" dataKey="odo_km" name="Odo km" fill="#3B82F6" fillOpacity={0.7} radius={[3, 3, 0, 0]} barSize={14} />
                    <Bar yAxisId="km" dataKey="gps_km" name="GPS km" radius={[3, 3, 0, 0]} barSize={14}>
                      {verifyData.map((d, i) => (
                        <Cell key={i} fill={d.flagged ? "#EF4444" : "#10B981"} fillOpacity={0.85} />
                      ))}
                    </Bar>
                    <Line
                      yAxisId="pct" type="monotone" dataKey="delta_pct" name="GPS Δ%"
                      stroke="#F59E0B" strokeWidth={2} dot={(props) => {
                        const { cx, cy, payload } = props as { cx: number; cy: number; payload: { flagged: boolean } };
                        return <circle key={`gd-${cx}`} cx={cx} cy={cy} r={payload.flagged ? 5 : 3}
                          fill={payload.flagged ? "#EF4444" : "#F59E0B"} stroke="none" />;
                      }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
                {/* Flag summary row */}
                {(() => {
                  const flags = verifyData.filter(d => d.flagged);
                  const understated = flags.filter(d => (d.delta_pct ?? 0) > 0);
                  const overstated  = flags.filter(d => (d.delta_pct ?? 0) < 0);
                  if (flags.length === 0) return (
                    <p className="text-xs text-emerald-400 mt-2">{t("gpsAllGood")}</p>
                  );
                  return (
                    <div className="flex gap-4 mt-2 text-xs">
                      {understated.length > 0 && (
                        <span className="text-amber-400">{t("gpsUnderstated", { count: understated.length })}</span>
                      )}
                      {overstated.length > 0 && (
                        <span className="text-red-400">{t("gpsOverstated", { count: overstated.length })}</span>
                      )}
                    </div>
                  );
                })()}
              </>
            );
          })()}
        </div>
      </div>

      {/* ── Fill Integrity Analysis ── */}
      <div className="fleet-card">
        <div className="flex items-center gap-2 mb-1">
          <h2 className="text-sm font-semibold text-foreground">{t("fillIntegrityTitle")}</h2>
          <InfoTooltip
            text={t("fillIntegrityTooltip")}
          />
        </div>
        <p className="text-xs text-muted-foreground mb-4">
          {avgEfficiency ? t("fillIntegritySubtitle", { eff: `${avgEfficiency} km/L` }) : t("fillIntegritySubtitleNoEff")}
        </p>

        {fillChartData.length < 2 ? (
          <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">{t("notEnoughFillData")}</div>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <ComposedChart data={fillChartData} margin={{ top: 4, right: 8, bottom: 4, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#9CA3AF" }} axisLine={false} tickLine={false} />
              <YAxis
                yAxisId="liters"
                tick={{ fontSize: 10, fill: "#9CA3AF" }}
                axisLine={false} tickLine={false}
                label={{ value: "Litres", angle: -90, position: "insideLeft", fontSize: 10, fill: "#9CA3AF", dy: 30 }}
                width={44}
              />
              <YAxis
                yAxisId="eff"
                orientation="right"
                tick={{ fontSize: 10, fill: "#9CA3AF" }}
                axisLine={false} tickLine={false}
                label={{ value: "km/L", angle: 90, position: "insideRight", fontSize: 10, fill: "#9CA3AF", dy: -20 }}
                width={36}
              />
              <Tooltip
                contentStyle={{ background: "#0F172A", border: "1px solid #334155", borderRadius: 8, fontSize: 12, color: "#F1F5F9" }}
                formatter={(value, name) => {
                  if (name === "Actual (L)")   return [`${value}L`, "Actual filled"];
                  if (name === "Expected (L)") return [`${value}L`, "Expected (based on km)"];
                  if (name === "km/L")         return [`${value}`, "Efficiency"];
                  return [value, name];
                }}
              />
              <Legend iconSize={8} wrapperStyle={{ fontSize: 11, color: "hsl(var(--muted-foreground))" }} />
              <Bar yAxisId="liters" dataKey="actual" name="Actual (L)" fill="#3B82F6" radius={[3, 3, 0, 0]}>
                {fillChartData.map((entry, i) => (
                  <Cell key={i} fill={entry.is_anomaly ? "#EF4444" : "#3B82F6"} fillOpacity={entry.is_anomaly ? 1 : 0.85} />
                ))}
              </Bar>
              <Bar yAxisId="liters" dataKey="expected" name="Expected (L)" fill="#F59E0B" fillOpacity={0.5} radius={[3, 3, 0, 0]} />
              <Line
                yAxisId="eff"
                type="monotone"
                dataKey="efficiency"
                name="km/L"
                stroke="#10B981"
                strokeWidth={2}
                dot={{ r: 3, fill: "#10B981" }}
                activeDot={{ r: 5 }}
                connectNulls
              />
            </ComposedChart>
          </ResponsiveContainer>
        )}

        {/* Per-fill summary table */}
        {fuelCycles.filter(c => c.km_driven !== null).slice(-5).length > 0 && (
          <div className="mt-4 pt-4 border-t border-border overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-muted-foreground">
                  <th className="text-left font-medium pb-2">{t("colDate")}</th>
                  <th className="text-right font-medium pb-2">{t("colActualL")}</th>
                  <th className="text-right font-medium pb-2">{t("colExpectedL")}</th>
                  <th className="text-right font-medium pb-2">{t("colDiscrepancy")}</th>
                  <th className="text-right font-medium pb-2">{t("colKmL")}</th>
                  <th className="text-right font-medium pb-2">{t("colKmDriven")}</th>
                  <th className="text-left font-medium pb-2 pl-3">{t("colStation")}</th>
                </tr>
              </thead>
              <tbody>
                {fuelCycles.filter(c => c.km_driven !== null).slice(-5).reverse().map((c, i) => {
                  const disc = c.discrepancy_pct;
                  const discColor = disc === null ? ""
                    : Math.abs(disc) < 5   ? "text-muted-foreground"
                    : disc > 0             ? "text-emerald-400"
                    :                        "text-red-400";
                  return (
                    <tr key={i} className={`border-t border-border/30 ${c.is_anomaly ? "bg-red-500/5" : ""}`}>
                      <td className="py-1.5 font-mono text-foreground">{fmtDateShort(c.fueled_at)}</td>
                      <td className="py-1.5 text-right font-mono text-foreground">{c.liters_filled}</td>
                      <td className="py-1.5 text-right font-mono text-muted-foreground">{c.expected_liters ?? "—"}</td>
                      <td className={`py-1.5 text-right font-mono ${discColor}`}>
                        {c.discrepancy_pct !== null ? `${c.discrepancy_pct > 0 ? "+" : ""}${c.discrepancy_pct}%` : "—"}
                      </td>
                      <td className={`py-1.5 text-right font-mono ${c.is_anomaly ? "text-red-400" : "text-foreground"}`}>
                        {c.efficiency_kmpl ?? "—"}
                      </td>
                      <td className="py-1.5 text-right font-mono text-muted-foreground">{c.km_driven?.toLocaleString() ?? "—"}</td>
                      <td className="py-1.5 pl-3 text-muted-foreground truncate max-w-[120px]">{c.station_name ?? "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Fuel Level Sensor Panel ── */}
      <div className={`fleet-card ${!vehicle.has_fuel_sensor ? "border-dashed" : ""}`}>
        <div className="flex items-center gap-2 mb-3">
          {/* Fuel dipstick icon — knob at top, thin rod below */}
          <svg className="w-4 h-4 text-muted-foreground shrink-0" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="12" cy="4.5" r="2.5" />
            <circle cx="12" cy="1.5" r="1.5" />
            <circle cx="15"  cy="4.5" r="1.5" />
            <circle cx="12" cy="7.5" r="1.5" />
            <circle cx="9"  cy="4.5" r="1.5" />
            <rect x="11.1" y="8.5" width="1.8" height="13.5" rx="0.9" />
          </svg>
          <h2 className="text-sm font-semibold text-foreground">{t("sensorPanelTitle")}</h2>
          {vehicle.has_fuel_sensor ? (
            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              {t("sensorLive")}
            </span>
          ) : (
            <span className="text-xs px-2 py-0.5 rounded-full bg-muted/60 text-muted-foreground border border-border">
              {t("sensorRequiresIot")}
            </span>
          )}
          <InfoTooltip
            text={t("sensorPanelTooltip")}
            side="bottom"
          />
        </div>

        {!vehicle.has_fuel_sensor ? (
          <div className="rounded-lg bg-muted/10 border border-border/50 px-6 py-8 text-center space-y-2">
            <p className="text-sm text-muted-foreground">
              {t("sensorNoData")}
            </p>
            <p className="text-xs text-muted-foreground max-w-lg mx-auto leading-relaxed">
              {t("sensorConnectDesc")}
            </p>
            <p className="text-xs text-muted-foreground/60 mt-2">
              {t("sensorInputsDesc")}
            </p>
          </div>
        ) : sensorReadings.length === 0 ? (
          <div className="h-40 flex items-center justify-center text-muted-foreground text-sm">
            {t("sensorNoReadings")}
          </div>
        ) : (
          <>
            {/* Stats row */}
            {(() => {
              const latest   = sensorReadings[sensorReadings.length - 1];
              const refills          = sensorEvents.filter(e => e.type === "refill");
              const drains           = sensorEvents.filter(e => e.type === "drain" && e.suspicious);
              const unrecordedRefills = sensorEvents.filter(e => e.type === "unrecorded_refill" || e.type === "unrecorded_refill_at_station");
              const totalRefillL     = refills.reduce((s, e) => s + e.delta_l, 0);
              const totalSuspicious  = drains.length + unrecordedRefills.length;
              return (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                  <div className="bg-muted/20 rounded-lg px-3 py-2">
                    <p className="text-xs text-muted-foreground mb-0.5">{t("sensorCurrentVolume")}</p>
                    <p className="font-mono font-semibold text-foreground">{latest.volume_l.toFixed(0)} L</p>
                  </div>
                  <div className="bg-muted/20 rounded-lg px-3 py-2">
                    <p className="text-xs text-muted-foreground mb-0.5">{t("sensorFuelTemp")}</p>
                    <p className="font-mono font-semibold text-foreground">{latest.temp_c} °C</p>
                  </div>
                  <div className="bg-muted/20 rounded-lg px-3 py-2">
                    <p className="text-xs text-muted-foreground mb-0.5">{t("sensorRefills10d")}</p>
                    <p className="font-mono font-semibold text-emerald-400">{refills.length} · +{totalRefillL.toFixed(0)} L</p>
                  </div>
                  <div className={`rounded-lg px-3 py-2 ${totalSuspicious > 0 ? "bg-red-500/10 border border-red-500/20" : "bg-muted/20"}`}>
                    <p className="text-xs text-muted-foreground mb-0.5">{t("sensorSuspiciousEvents")}</p>
                    <p className={`font-mono font-semibold ${totalSuspicious > 0 ? "text-red-400" : "text-foreground"}`}>
                      {totalSuspicious === 0 ? t("sensorNone") : t("sensorDetected", { count: totalSuspicious })}
                    </p>
                  </div>
                </div>
              );
            })()}

            {/* Zoom control bar — sits above the chart, never overlaps it */}
            <div className="flex items-center justify-between mb-2 min-h-[22px]">
              {zoomDomain ? (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 text-[11px] bg-amber-500/10 border border-amber-500/25 text-amber-300 font-mono rounded-full px-2.5 py-0.5">
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" className="flex-shrink-0">
                      <circle cx="4" cy="4" r="3" stroke="#F59E0B" strokeWidth="1.5"/>
                      <line x1="6.5" y1="6.5" x2="9" y2="9" stroke="#F59E0B" strokeWidth="1.5" strokeLinecap="round"/>
                    </svg>
                    {new Date(zoomDomain[0]).toLocaleString("en-MY", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kuala_Lumpur" })}
                    {" → "}
                    {new Date(zoomDomain[1]).toLocaleString("en-MY", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kuala_Lumpur" })}
                  </span>
                  <button
                    onClick={() => { setZoomDomain(null); setZoomLeft(null); setZoomRight(null); }}
                    className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full border border-border text-muted-foreground hover:text-foreground hover:border-foreground/40 transition-colors"
                    title="Reset to full view (or double-click chart)"
                  >
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 2L8 8M8 2L2 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
                    {t("zoomResetBtn")}
                  </button>
                  <span className="text-[10px] text-muted-foreground/40">{t("zoomOrEsc")}</span>
                </div>
              ) : (
                <span className="text-[10px] text-muted-foreground/40 select-none">
                  {t("zoomHint")}
                </span>
              )}
            </div>

            {/* Fuel level chart — gap-aware, drag-to-zoom, drag-to-pan, drain hover tooltips */}
            <div
              ref={sensorChartRef}
              className="relative select-none"
              onMouseDown={(e) => {
                if (!zoomDomain) return; // not zoomed — let Recharts handle zoom selection
                e.preventDefault();
                panStartXRef.current     = e.clientX;
                panStartDomainRef.current = zoomDomain;
                setIsPanning(true);
              }}
            >
              <ResponsiveContainer width="100%" height={220}>
                <ComposedChart
                  data={sensorChartData}
                  margin={{ top: 4, right: 8, bottom: 4, left: 0 }}
                  style={{ cursor: isPanning ? "grabbing" : isZooming ? "col-resize" : zoomDomain ? "grab" : "crosshair" }}
                  onMouseDown={(e) => {
                    if (zoomDomain) return; // panning handled by div wrapper above
                    if (e?.activeLabel) {
                      setZoomLeft(e.activeLabel as string);
                      setZoomRight(null);
                      setIsZooming(true);
                    }
                  }}
                  onMouseMove={(e) => {
                    if (isZooming && e?.activeLabel) {
                      setZoomRight(e.activeLabel as string);
                    }
                  }}
                  onMouseUp={() => {
                    if (isZooming && zoomLeft && zoomRight && zoomLeft !== zoomRight) {
                      const [a, b] = zoomLeft < zoomRight
                        ? [zoomLeft, zoomRight]
                        : [zoomRight, zoomLeft];
                      setZoomDomain([a, b]);
                    }
                    setIsZooming(false);
                    setZoomLeft(null);
                    setZoomRight(null);
                  }}
                  onDoubleClick={() => { setZoomDomain(null); setZoomLeft(null); setZoomRight(null); }}
                >
                  <defs>
                    <linearGradient id="sensorGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%"  stopColor="#3B82F6" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                  <XAxis
                    dataKey="ts"
                    tickFormatter={(v) => zoomDomain
                      ? new Date(v).toLocaleString("en-MY", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kuala_Lumpur" })
                      : new Date(v).toLocaleDateString("en-MY", { month: "short", day: "numeric" })
                    }
                    tick={{ fontSize: 10, fill: "#9CA3AF" }}
                    interval={zoomDomain ? "preserveStartEnd" : 24}
                    axisLine={false} tickLine={false}
                  />
                  <YAxis
                    yAxisId="vol"
                    tick={{ fontSize: 10, fill: "#9CA3AF" }}
                    axisLine={false} tickLine={false}
                    width={36}
                    label={{ value: "Litres", angle: -90, position: "insideLeft", fontSize: 10, fill: "#9CA3AF", dy: 24 }}
                  />
                  <YAxis
                    yAxisId="temp"
                    orientation="right"
                    tick={{ fontSize: 10, fill: "#9CA3AF" }}
                    axisLine={false} tickLine={false}
                    width={32}
                    domain={[20, 45]}
                    label={{ value: "°C", angle: 90, position: "insideRight", fontSize: 10, fill: "#9CA3AF", dy: -12 }}
                  />
                  <Tooltip
                    contentStyle={{ background: "#0F172A", border: "1px solid #334155", borderRadius: 8, fontSize: 12, color: "#F1F5F9" }}
                    labelFormatter={(v) => new Date(v as string).toLocaleString("en-MY", {
                      month: "short", day: "numeric",
                      hour: "2-digit", minute: "2-digit",
                      ...(zoomDomain ? { second: "2-digit" } : {}),
                      timeZone: "Asia/Kuala_Lumpur",
                    })}
                    formatter={(v, name) => {
                      if (v == null) return null;
                      return name === "Volume (L)" ? [`${v} L`, name] : [`${v} °C`, name];
                    }}
                  />
                  <Area
                    yAxisId="vol"
                    type="monotone"
                    dataKey="volume_l"
                    name="Volume (L)"
                    stroke="#3B82F6"
                    strokeWidth={2}
                    fill="url(#sensorGrad)"
                    connectNulls={false}
                    activeDot={{ r: 4, fill: "#3B82F6", stroke: "#0F172A", strokeWidth: 2 }}
                    dot={(props: { cx?: number; cy?: number; payload?: { event?: SensorEvent } }) => {
                      const { cx, cy, payload } = props;
                      if (!payload?.event || cx == null || cy == null) return <g key={`nd-${cx}-${cy}`} />;
                      const ev = payload.event;
                      const color = ev.type === "refill" ? "#10B981" : ev.type === "drain" ? "#EF4444" : ev.type === "unrecorded_refill_at_station" ? "#FB923C" : "#F59E0B";
                      const r     = ev.type === "refill" ? 5 : 7;
                      return (
                        <g key={`ed-${ev.ts}`}>
                          {/* Glow ring */}
                          <circle cx={cx} cy={cy} r={r + 4} fill={color} fillOpacity={0.15} />
                          {/* Main dot */}
                          <circle
                            cx={cx} cy={cy} r={r}
                            fill={color}
                            stroke="#0F172A"
                            strokeWidth={2}
                            style={{ cursor: "pointer" }}
                            onMouseEnter={(e) => {
                              if (isZooming || isPanning) return;
                              setHoverTooltip({ event: ev, x: e.clientX, y: e.clientY });
                            }}
                            onMouseLeave={() => setHoverTooltip(null)}
                            onMouseDown={(e) => {
                              e.stopPropagation(); // prevent chart zoom/pan from capturing this press
                              setHoverTooltip(null);
                              setDrainTooltip(prev =>
                                prev?.event.ts === ev.ts ? null : { event: ev, x: e.clientX, y: e.clientY }
                              );
                            }}
                          />
                        </g>
                      );
                    }}
                  />
                  <Line
                    yAxisId="temp"
                    type="monotone"
                    dataKey="temp_c"
                    name="Temp (°C)"
                    stroke="#F59E0B"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                    dot={false}
                    opacity={0.7}
                    connectNulls={false}
                  />
                  {/* Drag selection highlight */}
                  {isZooming && zoomLeft && zoomRight && (
                    <ReferenceArea
                      yAxisId="vol"
                      x1={zoomLeft}
                      x2={zoomRight}
                      fill="#F59E0B"
                      fillOpacity={0.08}
                      stroke="#F59E0B"
                      strokeOpacity={0.4}
                      strokeWidth={1}
                    />
                  )}
                </ComposedChart>
              </ResponsiveContainer>

              {/* Hover pill — title only, follows cursor */}
              {hoverTooltip && !drainTooltip && (() => {
                const ev = hoverTooltip.event;
                const isRefill  = ev.type === "refill";
                const isDrain   = ev.type === "drain";
                const isNearStn = ev.type === "unrecorded_refill_at_station";
                const color     = isRefill ? "#34D399" : isDrain ? "#F87171" : isNearStn ? "#FB923C" : "#FCD34D";
                const label     = isRefill ? t("eventRecordedRefill") : isDrain ? t("eventSuspiciousDrain") : isNearStn ? t("eventNearStationRefill") : t("eventUnrecordedRefill");
                const sign      = isDrain ? "" : "+";
                return (
                  <div
                    className="fixed z-[9999] pointer-events-none rounded-lg shadow-lg"
                    style={{
                      left: hoverTooltip.x + 12,
                      top: hoverTooltip.y - 16,
                      background: "#0F172A",
                      border: `1px solid rgba(255,255,255,0.12)`,
                      padding: "5px 10px",
                      whiteSpace: "nowrap",
                    }}
                  >
                    <span style={{ fontSize: 12, fontWeight: 600, color }}>{label}</span>
                    <span style={{ fontSize: 12, color: "#94A3B8", marginLeft: 6 }}>{sign}{ev.delta_l} L</span>
                    <span style={{ fontSize: 10, color: "#475569", marginLeft: 6 }}>{t("hoverClickDetails")}</span>
                  </div>
                );
              })()}

              {/* Click-to-open detail panel — stays open until X or Esc */}
              {drainTooltip && (() => {
                const isRefill     = drainTooltip.event.type === "refill";
                const isDrain      = drainTooltip.event.type === "drain";
                const isNearStn    = drainTooltip.event.type === "unrecorded_refill_at_station";
                const accentRgb    = isRefill ? "16,185,129" : isDrain ? "239,68,68" : isNearStn ? "251,146,60" : "245,158,11";
                const accentHex    = isRefill ? "#34D399" : isDrain ? "#F87171" : isNearStn ? "#FB923C" : "#FCD34D";
                const accentLight  = isRefill ? "#6EE7B7" : isDrain ? "#FCA5A5" : isNearStn ? "#FDBA74" : "#FDE68A";
                const heading      = isRefill ? t("eventRecordedRefill") : isDrain ? t("eventHeadingSuspiciousDrain") : isNearStn ? t("eventHeadingNearStation") : t("eventHeadingUnrecorded");
                const deltaLabel   = isDrain ? t("eventVolumeDrop") : t("eventVolumeIncrease");
                const chips        = isRefill
                  ? [t("eventChipRecorded"), t("eventChipNoAction")]
                  : isDrain
                  ? [t("eventChipCctv"), t("eventChipDriverLog"), t("eventChipFlagInspection")]
                  : isNearStn
                  ? [t("eventChipVerifyStation"), t("eventChipPumpLogs"), t("eventChipCrossCheck")]
                  : [t("eventChipCrossCheck"), t("eventChipInterview"), t("eventChipFlagAudit")];
                return (
                  <div
                    className="fixed z-[9999] w-72 rounded-xl shadow-2xl"
                    style={{
                      left: Math.min(drainTooltip.x + 14, window.innerWidth - 308),
                      top: Math.max(drainTooltip.y - 24, 8),
                      background: "#0F172A",
                      border: `1px solid rgba(${accentRgb},0.35)`,
                      padding: "12px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 8 }}>
                      <ShieldAlert style={{ width: 14, height: 14, color: accentHex, flexShrink: 0 }} />
                      <span style={{ fontSize: 12, fontWeight: 600, color: accentLight, flex: 1 }}>{heading}</span>
                      <button
                        onClick={() => setDrainTooltip(null)}
                        style={{ color: "#64748B", background: "none", border: "none", cursor: "pointer", padding: 2, lineHeight: 1, flexShrink: 0 }}
                        title="Close (Esc)"
                      >
                        ✕
                      </button>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, marginBottom: 8 }}>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ color: "#94A3B8" }}>{deltaLabel}</span>
                        <span style={{ fontFamily: "monospace", color: accentHex, fontWeight: 700 }}>
                          {isDrain ? "" : "+"}{drainTooltip.event.delta_l} L
                        </span>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ color: "#94A3B8" }}>{t("eventTime")}</span>
                        <span style={{ fontFamily: "monospace", color: "#E2E8F0" }}>
                          {new Date(drainTooltip.event.ts).toLocaleString("en-MY", {
                            month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
                            timeZone: "Asia/Kuala_Lumpur",
                          })} MYT
                        </span>
                      </div>
                      {drainTooltip.event.near_station && (
                        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 2 }}>
                          <span style={{ color: "#94A3B8" }}>{t("eventNearStation")}</span>
                          <span style={{ color: accentHex, fontWeight: 600, textAlign: "right", maxWidth: 160 }}>
                            {drainTooltip.event.near_station.name}
                            <span style={{ color: "#94A3B8", fontWeight: 400 }}> ≈{drainTooltip.event.near_station.distance_m} m</span>
                          </span>
                        </div>
                      )}
                    </div>
                    {drainTooltip.event.ai_suggestion && (
                      <p style={{ fontSize: 11, color: "#CBD5E1", lineHeight: 1.5, borderTop: "1px solid #1E293B", paddingTop: 8, marginBottom: 8 }}>
                        {drainTooltip.event.ai_suggestion}
                      </p>
                    )}
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {chips.map(chip => (
                        <span key={chip} style={{ fontSize: 10, padding: "2px 8px", borderRadius: 9999, border: `1px solid rgba(${accentRgb},0.4)`, color: accentLight }}>
                          {chip}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Events log */}
            {sensorEvents.length > 0 && (
              <div className="mt-4 pt-4 border-t border-border/50">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">{t("detectedEvents")}</p>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {sensorEvents.slice().reverse().map((e, i) => {
                    const isRefill   = e.type === "refill";
                    const isNearStn  = e.type === "unrecorded_refill_at_station";
                    const isUnrecord = e.type === "unrecorded_refill" || isNearStn;
                    const bgClass    = isRefill ? "bg-emerald-500/10" : isNearStn ? "bg-orange-500/10" : isUnrecord ? "bg-amber-500/10" : "bg-red-500/10";
                    const hoverClass = isRefill ? "hover:bg-emerald-500/20" : isNearStn ? "hover:bg-orange-500/20" : isUnrecord ? "hover:bg-amber-500/20" : "hover:bg-red-500/20";
                    const labelColor = isRefill ? "text-emerald-400" : isNearStn ? "text-orange-400" : isUnrecord ? "text-amber-400" : "text-red-400";
                    const label      = isRefill ? t("eventRefillLabel") : isNearStn ? t("eventNearStnLabel") : isUnrecord ? t("eventUnrecordLabel") : t("eventDrainLabel");
                    return (
                      <div
                        key={i}
                        className={`flex items-center gap-3 text-xs px-2 py-1 rounded cursor-pointer transition-colors ${bgClass} ${hoverClass}`}
                        title="Click to zoom chart to this event"
                        onClick={() => {
                          const evtMs = new Date(e.ts).getTime();
                          const windowMs = 4 * 60 * 60 * 1000; // ±4 hours
                          setZoomDomain([
                            new Date(evtMs - windowMs).toISOString(),
                            new Date(evtMs + windowMs).toISOString(),
                          ]);
                          setZoomLeft(null);
                          sensorChartRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                        }}
                      >
                        <span className={labelColor}>{label}</span>
                        <span className="font-mono text-foreground">
                          {e.delta_l > 0 ? "+" : ""}{e.delta_l} L
                        </span>
                        <span className="text-muted-foreground">
                          {new Date(e.ts).toLocaleString("en-MY", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </span>
                        {e.suspicious && (
                          <span className={`${isNearStn ? "text-orange-400" : isUnrecord ? "text-amber-400" : "text-red-400"} ml-auto`}>
                            {isNearStn && e.near_station ? `Near: ${e.near_station.name}` : isUnrecord ? t("eventUnrecordedWarn") : t("eventSuspicious")}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Recent Transactions ── */}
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

      </>}
    </div>
  );
}

// ── Register Sticker Modal ────────────────────────────────────────────────────

function RegisterStickerModal({
  vehicleId,
  onClose,
  onSaved,
}: {
  vehicleId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations("VehicleDetail");
  const [nfcNumber, setNfcNumber] = useState("");
  const [notes,      setNotes]      = useState("");
  const [saving,     setSaving]     = useState(false);
  const [error,      setError]      = useState("");

  const save = async () => {
    const trimmed = nfcNumber.trim();
    if (!trimmed || trimmed.length < 8 || trimmed.length > 32 || !/^[a-zA-Z0-9]+$/.test(trimmed)) {
      setError(t("registerTagError"));
      return;
    }
    setSaving(true);
    setError("");
    const res = await fetch(`/api/fleet/vehicles/${vehicleId}/sticker`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nfcNumber: trimmed, notes: notes.trim() || null }),
    });
    setSaving(false);
    if (!res.ok) {
      const d = await res.json() as { error?: string };
      setError(d.error ?? t("registerTagFailed"));
      return;
    }
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-card border border-border rounded-2xl w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b border-border">
          <div className="flex items-center gap-2">
            <Nfc className="w-4 h-4 text-primary" />
            <h3 className="font-semibold text-foreground">{t("registerStickerTitle")}</h3>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5 block">
              {t("registerTagLabel")} <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              placeholder={t("registerTagPh")}
              value={nfcNumber}
              onChange={e => setNfcNumber(e.target.value.toUpperCase())}
              maxLength={32}
              className="w-full text-sm bg-background border border-border rounded-lg px-3 py-2 font-mono focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <p className="text-xs text-muted-foreground mt-1">{t("registerTagHint")}</p>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5 block">{t("registerNotes")}</label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows={2}
              placeholder={t("registerNotesPh")}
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
            disabled={saving || !nfcNumber.trim()}
            className="px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {saving ? t("registerRegistering") : t("registerBtn")}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Destroy Sticker Modal ─────────────────────────────────────────────────────

const DESTROY_REASONS = ["damaged", "removed / tampered", "vehicle sold", "lost", "other"] as const;

function DestroyStickerModal({
  vehicleId,
  vehiclePlate,
  onClose,
  onSaved,
}: {
  vehicleId: string;
  vehiclePlate: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations("VehicleDetail");
  const [reason,      setReason]      = useState("");
  const [notes,       setNotes]       = useState("");
  const [plateInput,  setPlateInput]  = useState("");
  const [saving,      setSaving]      = useState(false);
  const [error,       setError]       = useState("");

  const confirmed = plateInput.trim().toUpperCase() === vehiclePlate.trim().toUpperCase();

  const save = async () => {
    if (!reason) { setError(t("destroyErrorReason")); return; }
    if (reason === "other" && !notes.trim()) { setError(t("destroyErrorNotes")); return; }
    if (!confirmed) { setError(t("destroyErrorPlate", { plate: vehiclePlate })); return; }
    setSaving(true);
    setError("");
    const res = await fetch(`/api/fleet/vehicles/${vehicleId}/sticker/destroy`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason, notes: notes.trim() || null }),
    });
    setSaving(false);
    if (!res.ok) {
      const d = await res.json() as { error?: string };
      setError(d.error ?? t("destroyFailed"));
      return;
    }
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-card border border-red-500/30 rounded-2xl w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between p-5 border-b border-border">
          <div className="flex items-center gap-2">
            <Trash2 className="w-4 h-4 text-red-400" />
            <h3 className="font-semibold text-foreground">{t("destroyStickerTitle")}</h3>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div className="rounded-lg bg-red-500/10 border border-red-500/20 px-4 py-3 text-xs text-red-300 leading-relaxed">
            {t("destroyWarning")}
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5 block">
              {t("destroyReasonLabel")} <span className="text-red-400">*</span>
            </label>
            <select
              value={reason}
              onChange={e => setReason(e.target.value)}
              className="w-full text-sm bg-background border border-border rounded-lg px-3 py-2 focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="">{t("destroyReasonPh")}</option>
              {DESTROY_REASONS.map(r => (
                <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5 block">
              {t("destroyNotesLabel")} {reason === "other" && <span className="text-red-400">*</span>}
            </label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows={2}
              placeholder={reason === "other" ? t("destroyNotesPh_other") : t("destroyNotesPh")}
              className="w-full text-sm bg-background border border-border rounded-lg px-3 py-2 resize-none focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5 block">
              {t("destroyConfirmLabel", { plate: vehiclePlate })}
            </label>
            <input
              type="text"
              value={plateInput}
              onChange={e => setPlateInput(e.target.value)}
              placeholder={vehiclePlate}
              className="w-full text-sm bg-background border border-border rounded-lg px-3 py-2 font-mono focus:outline-none focus:ring-1 focus:ring-red-500"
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
            disabled={saving || !reason || !confirmed}
            className="px-4 py-2 text-sm rounded-lg bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25 disabled:opacity-50 transition-colors"
          >
            {saving ? t("destroyDestroying") : t("destroyConfirmBtn")}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Assign Driver Modal ───────────────────────────────────────────────────────

function AssignDriverModal({
  vehicleId,
  driverOptions,
  onClose,
  onSaved,
}: {
  vehicleId: string;
  driverOptions: DriverOption[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations("VehicleDetail");
  const [driverId,   setDriverId]   = useState("");
  const [isPrimary,  setIsPrimary]  = useState(false);
  const [validFrom,  setValidFrom]  = useState(new Date().toISOString().slice(0, 10));
  const [validUntil, setValidUntil] = useState("");
  const [notes,      setNotes]      = useState("");
  const [saving,     setSaving]     = useState(false);
  const [error,      setError]      = useState("");
  const [search,     setSearch]     = useState("");

  const filtered = driverOptions.filter(d =>
    d.full_name.toLowerCase().includes(search.toLowerCase()) ||
    d.ic_number.includes(search)
  );

  const save = async () => {
    if (!driverId) { setError(t("assignErrorSelectDriver")); return; }
    setSaving(true);
    setError("");
    const res = await fetch(`/api/fleet/vehicles/${vehicleId}/assignments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        driverId,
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
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-border">
          <div className="flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-primary" />
            <h3 className="font-semibold text-foreground">{t("assignDriverTitle")}</h3>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Driver search + select */}
          <div>
            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1.5 block">{t("assignDriverLabel")}</label>
            <input
              type="text"
              placeholder={t("assignDriverSearch")}
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full text-sm bg-background border border-border rounded-lg px-3 py-2 mb-2 focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <div className="max-h-40 overflow-y-auto rounded-lg border border-border divide-y divide-border/50">
              {filtered.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">{t("assignDriverNoFound")}</p>
              ) : filtered.map(d => (
                <button
                  key={d.id}
                  onClick={() => setDriverId(d.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-muted/20 transition-colors ${
                    driverId === d.id ? "bg-primary/10 text-foreground" : "text-muted-foreground"
                  }`}
                >
                  <div>
                    <p className={`font-medium ${driverId === d.id ? "text-foreground" : ""}`}>{d.full_name}</p>
                    <p className="text-xs font-mono">{d.ic_number}</p>
                  </div>
                  {driverId === d.id && <span className="text-primary text-xs">✓</span>}
                </button>
              ))}
            </div>
          </div>

          {/* Primary toggle */}
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-foreground">{t("assignPrimaryDriver")}</p>
              <p className="text-xs text-muted-foreground">{t("assignPrimaryDriverDesc")}</p>
            </div>
            <button
              onClick={() => setIsPrimary(v => !v)}
              className={`relative w-10 h-5.5 rounded-full transition-colors ${isPrimary ? "bg-primary" : "bg-muted"}`}
              style={{ height: 22, width: 40 }}
            >
              <span
                className="absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white shadow transition-transform"
                style={{ width: 18, height: 18, transform: isPrimary ? "translateX(18px)" : "translateX(0)" }}
              />
            </button>
          </div>

          {/* Date range */}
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

          {/* Notes */}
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

        {/* Footer */}
        <div className="flex gap-3 justify-end p-5 border-t border-border">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm rounded-lg border border-border text-muted-foreground hover:text-foreground transition-colors"
          >
            {t("cancel")}
          </button>
          <button
            onClick={save}
            disabled={saving || !driverId}
            className="px-4 py-2 text-sm rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {saving ? t("assignSaving") : t("assignBtn")}
          </button>
        </div>
      </div>
    </div>
  );
}
