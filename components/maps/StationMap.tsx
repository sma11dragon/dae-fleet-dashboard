"use client";

import { useEffect, useRef } from "react";

interface Station {
  id: string;
  name: string;
  address: string | null;
  lat: string | null;
  lng: string | null;
  is_active: boolean;
}

interface Props {
  stations: Station[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type L = any;

function stationSVG(isActive: boolean): string {
  const color = isActive ? "#3B82F6" : "#6B7280";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="10" fill="${color}" stroke="white" stroke-width="2"/>
    <circle cx="12" cy="12" r="4" fill="white"/>
  </svg>`;
}

export function StationMap({ stations }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef       = useRef<L | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    import("leaflet").then((Leaflet) => {
      if (!containerRef.current || mapRef.current) return;

      if (!document.querySelector('link[href*="leaflet"]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }

      const map = Leaflet.map(containerRef.current!, {
        center: [3.8, 109.0],
        zoom: 6,
        zoomControl: true,
      });
      mapRef.current = map;

      Leaflet.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> © <a href="https://carto.com/">CARTO</a>',
        maxZoom: 19,
      }).addTo(map);

      const mappable = stations.filter((s) => s.lat && s.lng);
      const bounds: [number, number][] = [];

      mappable.forEach((station) => {
        const lat = parseFloat(station.lat!);
        const lng = parseFloat(station.lng!);
        bounds.push([lat, lng]);

        const icon = Leaflet.divIcon({
          html: stationSVG(station.is_active),
          className: "",
          iconSize:   [24, 24],
          iconAnchor: [12, 12],
        });

        const marker = Leaflet.marker([lat, lng], { icon });
        marker.bindPopup(
          `<div style="font-family:Inter,sans-serif;font-size:13px;min-width:160px">
            <strong>${station.name}</strong><br/>
            <span style="color:#6B7280;font-size:11px">${station.address ?? "No address"}</span><br/>
            <span style="color:${station.is_active ? "#10B981" : "#EF4444"};font-size:11px">
              ${station.is_active ? "● Active" : "● Inactive"}
            </span>
          </div>`
        );
        marker.addTo(map);
      });

      if (bounds.length > 1) {
        map.fitBounds(bounds, { padding: [24, 24] });
      } else if (bounds.length === 1) {
        map.setView(bounds[0], 12);
      }
    });

    return () => {
      if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={containerRef} className="w-full h-full" />;
}
