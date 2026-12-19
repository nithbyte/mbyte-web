"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export interface HeatDoctor {
  id: string;
  name: string;
  specialty: string;
  latitude: number;
  longitude: number;
  completed: number;
  target: number;
  coverage: number;
  heat: "HOT" | "WARM" | "COOL" | "COLD";
  isCore: boolean;
}

export const HEAT_COLORS: Record<HeatDoctor["heat"], string> = {
  HOT: "#DC2626",
  WARM: "#F97316",
  COOL: "#FACC15",
  COLD: "#64748B",
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Doctors plotted on a map, coloured and sized by how often they were called on. */
export function DoctorHeatMap({ doctors, onSelect }: { doctors: HeatDoctor[]; onSelect?: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!ref.current || mapRef.current) return;
    const map = L.map(ref.current, { zoomControl: true, attributionControl: true }).setView([13.08, 80.27], 6);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap contributors", maxZoom: 19, subdomains: ["a", "b", "c"] }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const pts = doctors.filter((d) => Number.isFinite(d.latitude) && Number.isFinite(d.longitude) && !(d.latitude === 0 && d.longitude === 0));
    const max = Math.max(1, ...pts.map((d) => d.completed));
    for (const d of pts) {
      const color = HEAT_COLORS[d.heat];
      const radius = 7 + Math.round((d.completed / max) * 15);
      const m = L.circleMarker([d.latitude, d.longitude], { radius, color, weight: d.isCore ? 3 : 1, fillColor: color, fillOpacity: 0.45 })
        .bindTooltip(`<strong>${esc(d.name)}</strong>${d.isCore ? " ★" : ""}<br/>${esc(d.specialty)}<br/>${d.completed} calls · target ${d.target} · ${Math.round(d.coverage)}%`, { direction: "top" })
        .addTo(layer);
      if (onSelect) m.on("click", () => onSelect(d.id));
    }
    if (pts.length) map.fitBounds(L.latLngBounds(pts.map((d) => [d.latitude, d.longitude] as [number, number])).pad(0.2), { maxZoom: 14 });
  }, [doctors, onSelect]);

  return <div ref={ref} className="h-[380px] w-full overflow-hidden rounded-b-2xl" role="img" aria-label="Map of doctors coloured by call coverage" />;
}
