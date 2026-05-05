"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  X, Car, User, Fuel, Clock, Shield, Gauge,
  AlertTriangle, ChevronRight, Droplets, TrendingUp,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer,
} from "recharts";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { RoleBadge } from "@/components/shared/RoleBadge";

interface VehicleDetail {
  id: string;
  plate: string;
  make: string | null;
  model: string | null;
  fuel_type: string;
  status: string;
  odometer_km: string | null;
  fuel_level_pct: string | null;
  driver_name: string | null;
  driver_status: string | null;
  last_fueled_at: string | null;
  last_spend_myr: string | null;
  last_fuel_type?: string | null;
  last_liters?: string | null;
  last_station_name?: string | null;
  has_anomaly?: boolean;
  last_anomaly_reason?: string | null;
  policy_name: string | null;
}

interface SeriesPoint {
  date: string;
  efficiency: number | null;
}

interface LastTx {
  fueled_at: string;
  driver_name: string | null;
  station_name: string | null;
  fuel_type: string;
  liters: string;
  total_myr: string;
  is_anomaly: boolean;
  anomaly_reason: string | null;
}

interface Props {
  vehicleId: string | null;
  vehicles: VehicleDetail[];
  onClose: () => void;
}

function FuelBar({ pct }: { pct: number }) {
  const color = pct > 50 ? "#10B981" : pct > 20 ? "#F59E0B" : "#EF4444";
  return (
    <div className="w-full bg-muted/60 rounded-full h-1.5 overflow-hidden">
      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-MY", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

function fmtDateShort(iso: string) {
  return new Date(iso).toLocaleDateString("en-MY", { month: "short", day: "numeric" });
}

function fmtMyr(v: string | number | null, currency = "MYR") {
  if (v == null) return "—";
  return `${currency} ${parseFloat(String(v)).toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function VehicleDrawer({ vehicleId, vehicles, onClose }: Props) {
  const router = useRouter();
  const t = useTranslations("VehicleDrawer");
  const tCommon = useTranslations("common");
  const [visible,          setVisible]          = useState(false);
  const [efficiencySeries, setEfficiencySeries] = useState<SeriesPoint[]>([]);
  const [lastTx,           setLastTx]           = useState<LastTx | null>(null);
  const [detailLoading,    setDetailLoading]    = useState(false);
  const [tankCapacity,     setTankCapacity]     = useState<number | null>(null);
  const [hasFuelSensor,    setHasFuelSensor]    = useState<boolean>(false);
  const [lastSensorVol,    setLastSensorVol]    = useState<number | null>(null);

  const vehicle = vehicles.find((v) => v.id === vehicleId) ?? null;
  const [primaryDriverName, setPrimaryDriverName] = useState<string | null>(null);

  // Slide-in animation
  useEffect(() => {
    if (vehicleId) {
      const t = setTimeout(() => setVisible(true), 10);
      return () => clearTimeout(t);
    } else {
      setVisible(false);
    }
  }, [vehicleId]);

  // Fetch detail data (efficiency chart + last tx + primary driver) when vehicle opens
  useEffect(() => {
    if (!vehicleId) {
      setEfficiencySeries([]);
      setLastTx(null);
      setPrimaryDriverName(null);
      return;
    }
    setDetailLoading(true);
    setTankCapacity(null);
    setHasFuelSensor(false);
    setLastSensorVol(null);
    setPrimaryDriverName(null);

    const detailFetch = fetch(`/api/fleet/vehicles/${vehicleId}`)
      .then((r) => r.ok ? r.json() : null)
      .then((d) => {
        if (!d) return;
        setEfficiencySeries(
          (d.efficiencySeries as SeriesPoint[]).filter((s) => s.efficiency !== null)
        );
        if (d.transactions?.length > 0) {
          setLastTx(d.transactions[0] as LastTx);
        }
        if (d.vehicle) {
          setTankCapacity(d.vehicle.tank_capacity_l ?? null);
          setHasFuelSensor(d.vehicle.has_fuel_sensor ?? false);
        }
        if (d.sensorReadings?.length > 0) {
          const last = d.sensorReadings[d.sensorReadings.length - 1] as { volume_l: number };
          setLastSensorVol(last.volume_l);
        }
      });

    const assignmentFetch = fetch(`/api/fleet/vehicles/${vehicleId}/assignments`)
      .then((r) => r.ok ? r.json() : null)
      .then((d: { assignments?: { is_primary: boolean; is_active: boolean; full_name: string }[] } | null) => {
        if (!d?.assignments) return;
        const primary = d.assignments.find(a => a.is_primary && a.is_active)
          ?? d.assignments.find(a => a.is_active);
        setPrimaryDriverName(primary?.full_name ?? null);
      });

    Promise.all([detailFetch, assignmentFetch]).finally(() => setDetailLoading(false));
  }, [vehicleId]);

  const handleClose = () => {
    setVisible(false);
    setTimeout(onClose, 250);
  };

  const handleViewDetails = () => {
    if (vehicleId) router.push(`/fleet/vehicles/${vehicleId}`);
    handleClose();
  };

  if (!vehicleId) return null;

  const fuelPct   = vehicle?.fuel_level_pct ? parseInt(vehicle.fuel_level_pct) : null;
  const fuelColor = fuelPct !== null
    ? fuelPct > 50 ? "text-emerald-400" : fuelPct > 20 ? "text-amber-400" : "text-red-400"
    : "text-muted-foreground";

  // Fuel volume: prefer live sensor reading, fall back to tank-capacity estimate
  const fuelVolL = lastSensorVol != null
    ? Math.round(lastSensorVol)
    : (tankCapacity != null && fuelPct != null)
      ? Math.round(tankCapacity * fuelPct / 100)
      : null;
  // fuelVolLabel resolved inside JSX via t() to access translations

  const hasDrainAlert = vehicle?.has_anomaly || lastTx?.is_anomaly;
  const drainReason   = vehicle?.last_anomaly_reason ?? lastTx?.anomaly_reason ?? "Suspected fuel irregularity";

  return (
    <div
      className={`
        fixed top-20 right-4
        w-80
        bg-card/95 backdrop-blur-md
        border border-border
        rounded-2xl shadow-2xl
        z-[1002]
        transition-all duration-250 ease-out
        flex flex-col
        max-h-[calc(100vh-100px)]
        ${visible ? "opacity-100 translate-y-0 scale-100" : "opacity-0 -translate-y-2 scale-95 pointer-events-none"}
      `}
    >
      {/* Header */}
      <div className="flex items-start justify-between p-4 border-b border-border/60 flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
            <Car className="w-4 h-4 text-primary" />
          </div>
          <div>
            <p className="font-mono font-bold text-foreground text-base leading-tight">{vehicle?.plate ?? "—"}</p>
            <p className="text-xs text-muted-foreground leading-tight">
              {vehicle ? `${vehicle.make ?? ""} ${vehicle.model ?? ""}`.trim() || t("vehicleFallback") : t("loading")}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {vehicle && (
            <StatusBadge
              status={vehicle.status as "active" | "idle" | "maintenance" | "offline" | "suspended"}
              pulse={vehicle.status === "active"}
            />
          )}
          <button
            onClick={handleClose}
            className="text-muted-foreground hover:text-foreground p-1 rounded-lg hover:bg-muted/50 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto">
        {!vehicle ? (
          <div className="p-4 text-sm text-muted-foreground">{t("notFound")}</div>
        ) : (
          <div className="p-4 space-y-4">

            {/* ── Fuel Drain Alert ── */}
            {hasDrainAlert && (
              <div className="flex items-start gap-2.5 bg-red-500/10 border border-red-500/25 rounded-xl p-3">
                <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-red-400">{t("drainAlertTitle")}</p>
                  <p className="text-[11px] text-red-300/80 mt-0.5 leading-snug">{drainReason}</p>
                </div>
              </div>
            )}

            {/* ── Fuel level ── */}
            <div>
              <div className="flex items-center justify-between gap-3 mb-1.5">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Fuel className="w-3.5 h-3.5" />
                  {t("fuelLevel")}
                </div>
                <div className="flex items-center gap-1.5">
                  {fuelVolL != null && (
                    <span className="text-xs text-muted-foreground font-mono">
                      {fuelVolL} L
                      <span className="text-[10px] ml-0.5 opacity-60">({hasFuelSensor ? t("sensor") : t("est")})</span>
                    </span>
                  )}
                  <span className={`text-xs font-mono font-semibold ${fuelColor}`}>
                    {fuelPct !== null ? `${fuelPct}%` : "—"}
                  </span>
                </div>
              </div>
              {fuelPct !== null ? <FuelBar pct={fuelPct} /> : null}
              {fuelPct !== null && fuelPct <= 20 && (
                <p className="text-[11px] text-red-400 flex items-center gap-1 mt-1">
                  <AlertTriangle className="w-3 h-3" /> {t("lowFuel")}
                </p>
              )}
            </div>

            {/* ── Driver + Odometer ── */}
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-muted/30 rounded-lg p-2.5">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider flex items-center gap-1 mb-1">
                  <User className="w-3 h-3" /> {t("driver")}
                </p>
                {primaryDriverName ? (
                  <>
                    <p className="text-xs font-medium text-foreground leading-tight truncate mb-1">{primaryDriverName}</p>
                    <RoleBadge isPrimary={true} />
                  </>
                ) : vehicle.driver_name ? (
                  <p className="text-xs font-medium text-foreground leading-tight truncate">{vehicle.driver_name}</p>
                ) : (
                  <p className="text-xs text-muted-foreground italic">{t("noDriver")}</p>
                )}
              </div>
              <div className="bg-muted/30 rounded-lg p-2.5">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider flex items-center gap-1 mb-1">
                  <Gauge className="w-3 h-3" /> {t("odometer")}
                </p>
                <p className="text-xs font-mono font-medium text-foreground leading-tight">
                  {vehicle.odometer_km ? `${parseInt(vehicle.odometer_km).toLocaleString()} km` : "—"}
                </p>
              </div>
            </div>

            {/* ── Fuel Efficiency Sparkline ── */}
            <div className="bg-muted/20 rounded-xl p-3">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider flex items-center gap-1 mb-2">
                <TrendingUp className="w-3 h-3" /> {t("fuelEfficiency")}
              </p>
              {detailLoading ? (
                <div className="h-[72px] flex items-center justify-center">
                  <div className="w-4 h-4 border-2 border-primary/40 border-t-primary rounded-full animate-spin" />
                </div>
              ) : efficiencySeries.length < 2 ? (
                <div className="h-[72px] flex items-center justify-center text-[11px] text-muted-foreground">
                  {t("notEnoughData")}
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={72}>
                  <LineChart data={efficiencySeries} margin={{ top: 2, right: 4, bottom: 2, left: -28 }}>
                    <XAxis dataKey="date" tickFormatter={fmtDateShort} tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }} interval="preserveStartEnd" />
                    <YAxis tick={{ fontSize: 9, fill: "hsl(var(--muted-foreground))" }} />
                    <Tooltip
                      contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 11 }}
                      labelFormatter={(v) => fmtDate(v as string)}
                      formatter={(v) => v != null ? [`${v} km/L`, t("efficiency")] : ["—", t("efficiency")]}
                    />
                    <Line
                      type="monotone" dataKey="efficiency" stroke="#3B82F6"
                      strokeWidth={1.5} dot={false} activeDot={{ r: 3 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* ── Last Fueling ── */}
            <div className="bg-muted/20 rounded-xl p-3">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider flex items-center gap-1 mb-2">
                <Droplets className="w-3 h-3" /> {t("lastFueling")}
              </p>
              {detailLoading ? (
                <div className="h-10 animate-pulse bg-muted/30 rounded" />
              ) : lastTx ? (
                <div className="space-y-1.5">
                  <div className="flex justify-between items-baseline">
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {fmtDate(lastTx.fueled_at)}
                    </span>
                  </div>
                  {lastTx.station_name && (
                    <p className="text-xs font-medium text-foreground truncate">{lastTx.station_name}</p>
                  )}
                  <div className="flex justify-between items-center pt-0.5">
                    <span className="text-xs text-muted-foreground">
                      {lastTx.fuel_type} · {parseFloat(lastTx.liters).toFixed(1)} L
                    </span>
                    <span className="text-xs font-mono font-semibold text-foreground">
                      {fmtMyr(lastTx.total_myr, tCommon("currencyCode"))}
                    </span>
                  </div>
                  {lastTx.is_anomaly && (
                    <p className="text-[11px] text-red-400 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" />
                      {lastTx.anomaly_reason ?? t("anomalyFlagged")}
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">{t("noTransactions")}</p>
              )}
            </div>

            {/* ── Policy ── */}
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground flex items-center gap-1">
                <Shield className="w-3 h-3" /> {t("policy")}
              </span>
              <span className="font-medium text-foreground">{vehicle.policy_name ?? t("policyNone")}</span>
            </div>

          </div>
        )}
      </div>

      {/* Footer — View details */}
      <div className="p-3 border-t border-border/60 flex-shrink-0">
        <button
          onClick={handleViewDetails}
          className="w-full flex items-center justify-center gap-1.5 text-xs text-primary hover:text-primary/80 border border-primary/20 hover:border-primary/40 rounded-lg py-2 transition-colors"
        >
          {t("viewFullProfile")}
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
