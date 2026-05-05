"use client";

import { useEffect, useRef } from "react";

export interface VehiclePin {
  id: string;
  plate: string;
  make: string | null;
  model: string | null;
  status: string;
  fuel_level_pct: string | null;
  last_lat: string | null;
  last_lng: string | null;
  driver_name: string | null;
  has_anomaly?: boolean;
  violation_count?: number;
}

export interface StationPin {
  id: string;
  name: string;
  address: string | null;
  lat: string;
  lng: string;
  company_id: string;
  company_name: string;
}

interface Props {
  vehicles: VehiclePin[];
  onSelectVehicle: (id: string) => void;
  fuelDrainIds?: Set<string>;
  stations?: StationPin[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type L = any;

// Maps company_id suffix to logo path in /logos/
function stationLogoPath(companyId: string): string {
  if (companyId.endsWith("000000000001")) return "/logos/caltex_logo.png";  // DAE Energy (MY)
  if (companyId.endsWith("000000000002")) return "/logos/caltex_logo.png";  // PetroMas (MY)
  if (companyId.endsWith("000000000003")) return "/logos/petros_logo.png";  // Petros (MY)
  if (companyId.endsWith("000000000004")) return "/logos/xcel_logo.jpg";    // Xcel (MY)
  if (companyId.endsWith("000000000005")) return "/logos/ptt_logo.png";     // PTT (TH)
  if (companyId.endsWith("000000000006")) return "/logos/bangchak_logo.svg"; // Bangchak (TH)
  if (companyId.endsWith("000000000007")) return "/logos/caltex_logo.png";  // Caltex TH
  return "/logos/caltex_logo.png";
}

function statusColor(status: string): string {
  switch (status) {
    case "active":      return "#10B981";
    case "idle":        return "#F59E0B";
    case "maintenance": return "#8B5CF6";
    case "suspended":   return "#EF4444";
    default:            return "#6B7280";
  }
}

interface MarkerInfo {
  svg: string;
  iconSize: [number, number];
  iconAnchor: [number, number];
}

function buildMarker(status: string, plate: string, violationCount: number): MarkerInfo {
  const color     = statusColor(status);
  const parts     = plate.trim().split(/\s+/);
  const prefix    = parts.slice(0, -1).join(" ");
  const num       = parts[parts.length - 1];
  const hasPrefix = prefix.length > 0;

  const badge = violationCount > 0
    ? `<circle cx="52" cy="7" r="8" fill="#EF4444" stroke="white" stroke-width="1.5"/>
       <text x="52" y="11" text-anchor="middle" font-family="sans-serif" font-size="${violationCount > 9 ? 7 : 9}" font-weight="800" fill="white">${violationCount > 9 ? "9+" : violationCount}</text>`
    : "";

  if (hasPrefix) {
    return {
      svg: `<svg xmlns="http://www.w3.org/2000/svg" width="60" height="50" viewBox="0 0 60 50" style="pointer-events:none;display:block;overflow:visible">
        <rect x="1" y="1" width="58" height="36" rx="7" fill="${color}" stroke="white" stroke-width="2"/>
        <text x="30" y="16" text-anchor="middle" font-family="monospace" font-size="9" font-weight="600" fill="rgba(255,255,255,0.80)" letter-spacing="1">${prefix}</text>
        <text x="30" y="31" text-anchor="middle" font-family="monospace" font-size="14" font-weight="800" fill="white" letter-spacing="1">${num}</text>
        <polygon points="24,34 36,34 30,47" fill="${color}"/>
        <polyline points="24,37 30,48 36,37" fill="none" stroke="white" stroke-width="1.5" stroke-linejoin="round"/>
        ${badge}
      </svg>`,
      iconSize:   [60, 50],
      iconAnchor: [30, 48],
    };
  }

  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="60" height="42" viewBox="0 0 60 42" style="pointer-events:none;display:block;overflow:visible">
      <rect x="1" y="1" width="58" height="28" rx="7" fill="${color}" stroke="white" stroke-width="2"/>
      <text x="30" y="20" text-anchor="middle" font-family="monospace" font-size="13" font-weight="800" fill="white">${plate}</text>
      <polygon points="24,26 36,26 30,39" fill="${color}"/>
      <polyline points="24,29 30,40 36,29" fill="none" stroke="white" stroke-width="1.5" stroke-linejoin="round"/>
      ${badge}
    </svg>`,
    iconSize:   [60, 42],
    iconAnchor: [30, 40],
  };
}

function renderMarkers(
  map: L,
  Leaflet: L,
  vehicles: VehiclePin[],
  fuelDrainIds: Set<string>,
  cbRef: React.MutableRefObject<(id: string) => void>,
  markersRef: React.MutableRefObject<Map<string, L>>,
  isFirstRender: boolean,
) {
  const currentIds = new Set(vehicles.map((v) => v.id));

  // Remove stale markers
  markersRef.current.forEach((marker, id) => {
    if (!currentIds.has(id)) {
      marker.remove();
      markersRef.current.delete(id);
    }
  });

  const bounds: [number, number][] = [];

  vehicles.forEach((vehicle) => {
    if (!vehicle.last_lat || !vehicle.last_lng) return;

    const lat     = parseFloat(vehicle.last_lat);
    const lng     = parseFloat(vehicle.last_lng);
    const violationCount = (vehicle.violation_count ?? 0)
      || (fuelDrainIds.has(vehicle.id) || (vehicle.has_anomaly ?? false) ? 1 : 0);
    const marker_info    = buildMarker(vehicle.status, vehicle.plate, violationCount);
    const icon           = Leaflet.divIcon({
      html:       marker_info.svg,
      className:  "vehicle-pin",
      iconSize:   marker_info.iconSize,
      iconAnchor: marker_info.iconAnchor,
    });

    bounds.push([lat, lng]);

    const existing = markersRef.current.get(vehicle.id);
    if (existing) {
      existing.setIcon(icon);
    } else {
      const marker = Leaflet.marker([lat, lng], { icon });
      marker.addTo(map);
      const el = marker.getElement();
      if (el) {
        el.style.cursor = "pointer";
        el.addEventListener("click", () => cbRef.current(vehicle.id));
      }
      markersRef.current.set(vehicle.id, marker);
    }
  });

  // Auto-fit bounds only on first render
  if (isFirstRender && bounds.length > 1) {
    map.fitBounds(bounds, { padding: [32, 32] });
  } else if (isFirstRender && bounds.length === 1) {
    map.setView(bounds[0], 13);
  }
}

function renderStationMarkers(
  map: L,
  Leaflet: L,
  stations: StationPin[],
  stationMarkersRef: React.MutableRefObject<Map<string, L>>,
) {
  const currentIds = new Set(stations.map((s) => s.id));

  stationMarkersRef.current.forEach((marker, id) => {
    if (!currentIds.has(id)) {
      marker.remove();
      stationMarkersRef.current.delete(id);
    }
  });

  stations.forEach((station) => {
    if (stationMarkersRef.current.has(station.id)) return;

    const lat = parseFloat(station.lat);
    const lng = parseFloat(station.lng);
    if (isNaN(lat) || isNaN(lng)) return;

    const logoSrc = stationLogoPath(station.company_id);
    const icon = Leaflet.divIcon({
      html: `<div style="
        width:38px;height:38px;border-radius:50%;
        background:white;border:2px solid #e5e7eb;
        box-shadow:0 2px 6px rgba(0,0,0,0.25);
        display:flex;align-items:center;justify-content:center;
        overflow:hidden;cursor:default;
      ">
        <img src="${logoSrc}" alt="${station.name}"
          style="width:32px;height:32px;object-fit:contain;border-radius:50%;" />
      </div>`,
      className:  "station-pin",
      iconSize:   [38, 38],
      iconAnchor: [19, 19],
    });

    const marker = Leaflet.marker([lat, lng], { icon, zIndexOffset: -100 });
    marker.addTo(map);
    marker.bindTooltip(
      `<strong>${station.name}</strong>${station.address ? `<br/><span style="font-size:11px;color:#6b7280">${station.address}</span>` : ""}`,
      { direction: "top", offset: [0, -22], opacity: 0.95 }
    );
    stationMarkersRef.current.set(station.id, marker);
  });
}

export function VehicleMap({ vehicles, onSelectVehicle, fuelDrainIds = new Set(), stations = [] }: Props) {
  const containerRef       = useRef<HTMLDivElement>(null);
  const mapRef             = useRef<L | null>(null);
  const leafletRef         = useRef<L | null>(null);
  const markersRef         = useRef<Map<string, L>>(new Map());
  const stationMarkersRef  = useRef<Map<string, L>>(new Map());
  const cbRef              = useRef(onSelectVehicle);
  const vehiclesRef        = useRef(vehicles);
  const drainRef           = useRef(fuelDrainIds);
  const stationsRef        = useRef(stations);
  const doRenderRef        = useRef<(() => void) | null>(null);
  const firstRenderRef     = useRef(true);

  useEffect(() => { cbRef.current = onSelectVehicle; }, [onSelectVehicle]);

  // Keep refs in sync and re-render markers whenever vehicles/drainIds change
  useEffect(() => {
    vehiclesRef.current = vehicles;
    drainRef.current    = fuelDrainIds;

    if (doRenderRef.current) {
      doRenderRef.current();
      firstRenderRef.current = false;
    }
  }, [vehicles, fuelDrainIds]);

  // Re-render station pins when stations list changes
  useEffect(() => {
    stationsRef.current = stations;
    if (mapRef.current && leafletRef.current) {
      renderStationMarkers(mapRef.current, leafletRef.current, stationsRef.current, stationMarkersRef);
    }
  }, [stations]);

  // Map initialisation — runs once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    import("leaflet").then((Leaflet) => {
      if (!containerRef.current || mapRef.current) return;

      // @ts-expect-error — internal Leaflet icon path
      delete Leaflet.Icon.Default.prototype._getIconUrl;
      Leaflet.Icon.Default.mergeOptions({
        iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        iconUrl:       "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        shadowUrl:     "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
      });

      if (!document.querySelector('link[href*="leaflet"]')) {
        const link = document.createElement("link");
        link.rel  = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }

      if (!document.getElementById("vehicle-pin-style")) {
        const style = document.createElement("style");
        style.id = "vehicle-pin-style";
        style.textContent = [
          `.vehicle-pin { background: none !important; border: none !important; padding: 0 !important; overflow: visible !important; }`,
          `.station-pin  { background: none !important; border: none !important; padding: 0 !important; }`,
        ].join("\n");
        document.head.appendChild(style);
      }

      const map = Leaflet.map(containerRef.current!, { center: [3.8, 109.0], zoom: 6, zoomControl: true });
      mapRef.current     = map;
      leafletRef.current = Leaflet;

      Leaflet.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> © <a href="https://carto.com/">CARTO</a>',
        maxZoom: 19,
      }).addTo(map);

      // Station pins (rendered first so they sit below vehicle pins)
      renderStationMarkers(map, Leaflet, stationsRef.current, stationMarkersRef);

      // Define the render function and store it for reactive updates
      doRenderRef.current = () => {
        renderMarkers(
          mapRef.current,
          leafletRef.current,
          vehiclesRef.current,
          drainRef.current,
          cbRef,
          markersRef,
          firstRenderRef.current,
        );
      };

      // Initial render with whatever vehicles data is available now
      doRenderRef.current();
      firstRenderRef.current = false;
    });

    return () => {
      if (mapRef.current) {
        mapRef.current.stop();
        mapRef.current.remove();
        mapRef.current = null;
      }
      doRenderRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={containerRef} className="w-full h-full" />;
}
