"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { X, CheckCircle2 } from "lucide-react";

interface DriverOption { id: string; full_name: string; status?: string; }
interface VehicleOption { id: string; plate: string; status?: string; }

function SearchableMultiSelect({
  options,
  selectedIds,
  onToggle,
  getLabel,
  placeholder,
  loading,
  single,
}: {
  options: { id: string }[];
  selectedIds: string[];
  onToggle: (id: string) => void;
  getLabel: (item: { id: string }) => string;
  placeholder: string;
  loading: boolean;
  single?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filtered = options.filter(o =>
    getLabel(o).toLowerCase().includes(search.toLowerCase())
  );
  const selected = options.filter(o => selectedIds.includes(o.id));

  return (
    <div className="relative" ref={ref}>
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-1.5">
          {selected.map(o => (
            <span
              key={o.id}
              className="inline-flex items-center gap-1 px-2 py-0.5 bg-[rgba(76,132,255,0.15)] border border-[rgba(76,132,255,0.3)] text-[var(--dae-blue-400)] rounded-md text-[11px]"
            >
              {getLabel(o)}
              <button type="button" onClick={() => onToggle(o.id)} className="hover:text-white transition-colors">
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}
      <input
        value={search}
        onChange={e => { setSearch(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        placeholder={placeholder}
        disabled={loading}
        className="w-full bg-white/[0.05] border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder:text-white/25 focus:outline-none focus:border-[var(--dae-blue-500)] disabled:opacity-50"
      />
      {open && filtered.length > 0 && (
        <div className="absolute z-20 top-full left-0 right-0 mt-1 bg-[#1A1B2E] border border-white/15 rounded-xl shadow-2xl max-h-44 overflow-y-auto">
          {filtered.map(o => {
            const sel = selectedIds.includes(o.id);
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  if (single) {
                    onToggle(o.id);
                    setOpen(false);
                    setSearch("");
                  } else {
                    onToggle(o.id);
                    setSearch("");
                  }
                }}
                className={`w-full flex items-center justify-between px-3 py-2 text-[12px] text-left hover:bg-white/[0.06] transition-colors ${
                  sel ? "text-[var(--dae-blue-400)]" : "text-white/70"
                }`}
              >
                {getLabel(o)}
                {sel && <CheckCircle2 className="w-3 h-3 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function TargetSelector({
  scope,
  driverIds,
  vehicleIds,
  onDriverChange,
  onVehicleChange,
}: {
  scope: string;
  driverIds: string[];
  vehicleIds: string[];
  onDriverChange: (ids: string[]) => void;
  onVehicleChange: (ids: string[]) => void;
}) {
  const t = useTranslations("TargetSelector");
  const tCommon = useTranslations("common");
  const [drivers, setDrivers] = useState<DriverOption[]>([]);
  const [vehicles, setVehicles] = useState<VehicleOption[]>([]);
  const [loadingDrivers, setLoadingDrivers] = useState(false);
  const [loadingVehicles, setLoadingVehicles] = useState(false);

  useEffect(() => {
    if (scope === "driver" || scope === "driver_vehicle_pair") {
      setLoadingDrivers(true);
      fetch("/api/fleet/drivers")
        .then(r => r.json())
        .then(d => setDrivers(
          (d.drivers ?? []).filter((dr: DriverOption) => !dr.status || dr.status === "active")
        ))
        .finally(() => setLoadingDrivers(false));
    } else {
      setDrivers([]);
    }
    if (scope === "vehicle" || scope === "driver_vehicle_pair") {
      setLoadingVehicles(true);
      fetch("/api/fleet/vehicles")
        .then(r => r.json())
        .then(d => setVehicles(d.vehicles ?? []))
        .finally(() => setLoadingVehicles(false));
    } else {
      setVehicles([]);
    }
  }, [scope]);

  if (scope === "fleet") return null;

  const isPair = scope === "driver_vehicle_pair";

  const toggleDriver = (id: string) => {
    if (isPair) { onDriverChange([id]); return; }
    onDriverChange(driverIds.includes(id)
      ? driverIds.filter(x => x !== id)
      : [...driverIds, id]);
  };

  const toggleVehicle = (id: string) => {
    if (isPair) { onVehicleChange([id]); return; }
    onVehicleChange(vehicleIds.includes(id)
      ? vehicleIds.filter(x => x !== id)
      : [...vehicleIds, id]);
  };

  return (
    <div className="space-y-3 pt-1">
      <div className="h-px bg-white/8" />
      {(scope === "driver" || isPair) && (
        <div>
          <label className="block text-[11px] text-white/40 uppercase tracking-wider mb-1.5">
            {isPair ? t("driverLabel") : t("targetDrivers")}
            {!isPair && (
              <span className="ml-1 text-white/20 normal-case tracking-normal font-normal">
                {t("allDriversHint")}
              </span>
            )}
          </label>
          <SearchableMultiSelect
            options={drivers}
            selectedIds={driverIds}
            onToggle={toggleDriver}
            getLabel={d => (d as DriverOption).full_name}
            placeholder={loadingDrivers ? tCommon("loading") : t("searchDrivers")}
            loading={loadingDrivers}
            single={isPair}
          />
        </div>
      )}
      {(scope === "vehicle" || isPair) && (
        <div>
          <label className="block text-[11px] text-white/40 uppercase tracking-wider mb-1.5">
            {isPair ? t("vehicleLabel") : t("targetVehicles")}
            {!isPair && (
              <span className="ml-1 text-white/20 normal-case tracking-normal font-normal">
                {t("allVehiclesHint")}
              </span>
            )}
          </label>
          <SearchableMultiSelect
            options={vehicles}
            selectedIds={vehicleIds}
            onToggle={toggleVehicle}
            getLabel={v => (v as VehicleOption).plate}
            placeholder={loadingVehicles ? tCommon("loading") : t("searchByPlate")}
            loading={loadingVehicles}
            single={isPair}
          />
        </div>
      )}
    </div>
  );
}
