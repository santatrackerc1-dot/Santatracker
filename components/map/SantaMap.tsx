"use client";
import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, Map as MLMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { feature } from "topojson-client";
import type { Topology } from "topojson-specification";
import type { Schedule, TrackingState } from "@/lib/tracking/types";
import { NORTH_POLE } from "@/lib/data/destinations";
import { samplePath, splitAtAntimeridian } from "@/lib/geo/geo";

interface Props { schedule: Schedule; state: TrackingState; follow: boolean; focusId?: string | null; onSelectStop?: (id: string) => void }

const EMPTY = { type: "FeatureCollection", features: [] } as const;

function routeLines(schedule: Schedule, upTo: "visited" | "upcoming", visited: number) {
  const pts = [NORTH_POLE, ...schedule.stops.map((s) => s.dest), NORTH_POLE];
  const feats: GeoJSON.Feature[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const legIndex = i; // leg i leads to stop i (or back to the pole)
    const done = legIndex < visited;
    if ((upTo === "visited") !== done) continue;
    const seg = samplePath(pts[i], pts[i + 1], 48);
    feats.push({ type: "Feature", properties: {}, geometry: { type: "MultiLineString", coordinates: splitAtAntimeridian(seg) } });
  }
  return { type: "FeatureCollection" as const, features: feats };
}

export default function SantaMap({ schedule, state, follow, focusId, onSelectStop }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const sleighRef = useRef<HTMLDivElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lastVisited = useRef(-1);
  const onSelectRef = useRef(onSelectStop);
  onSelectRef.current = onSelectStop;

  useEffect(() => {
    if (!el.current) return;
    let map: MLMap;
    try {
      map = new maplibregl.Map({
        container: el.current,
        style: { version: 8, sources: {}, layers: [{ id: "bg", type: "background", paint: { "background-color": "#071026" } }] },
        center: [-40, 25], zoom: 1.3, minZoom: 0.8, maxZoom: 9, attributionControl: { compact: true },
      });
    } catch { setError("Map could not start (WebGL unavailable)."); return; }
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

    map.on("load", async () => {
      try {
        const res = await fetch("/data/countries-110m.json");
        if (!res.ok) throw new Error(String(res.status));
        const topo = (await res.json()) as Topology;
        const countries = feature(topo, topo.objects.countries as never);
        map.addSource("countries", { type: "geojson", data: countries as never });
        map.addLayer({ id: "land", type: "fill", source: "countries", paint: { "fill-color": "#13264a" } });
        map.addLayer({ id: "borders", type: "line", source: "countries", paint: { "line-color": "#27406d", "line-width": 0.6 } });
      } catch { setError("Country outlines failed to load; tracking still works."); }

      map.addSource("route-done", { type: "geojson", data: EMPTY as never });
      map.addSource("route-todo", { type: "geojson", data: EMPTY as never });
      map.addLayer({ id: "route-todo", type: "line", source: "route-todo", paint: { "line-color": "#8fa0c4", "line-width": 1.2, "line-dasharray": [2, 2], "line-opacity": 0.7 } });
      map.addLayer({ id: "route-done", type: "line", source: "route-done", paint: { "line-color": "#d4af37", "line-width": 2.2 } });

      const stopsFC = { type: "FeatureCollection", features: schedule.stops.map((s) => ({ type: "Feature", properties: { id: s.dest.id, name: s.dest.name, index: s.index, featured: !!s.dest.featured }, geometry: { type: "Point", coordinates: [s.dest.lon, s.dest.lat] } })) };
      map.addSource("stops", { type: "geojson", data: stopsFC as never });
      map.addLayer({ id: "stops", type: "circle", source: "stops", paint: { "circle-radius": ["case", ["get", "featured"], 7, 4.5], "circle-color": ["case", ["==", ["get", "visited"], true], "#1f8a4c", "#c8102e"], "circle-stroke-color": "#eef3ff", "circle-stroke-width": 1 } });
      map.on("click", "stops", (e) => { const id = e.features?.[0]?.properties?.id as string | undefined; if (id) onSelectRef.current?.(id); });
      const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10 });
      map.on("mouseenter", "stops", (e) => { map.getCanvas().style.cursor = "pointer"; const f = e.features?.[0]; if (f) popup.setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number]).setText(String(f.properties?.name)).addTo(map); });
      map.on("mouseleave", "stops", () => { map.getCanvas().style.cursor = ""; popup.remove(); });

      const node = document.createElement("div");
      node.setAttribute("role", "img"); node.setAttribute("aria-label", "Santa's sleigh");
      node.style.cssText = "font-size:30px;line-height:1;filter:drop-shadow(0 0 6px #d4af37);transition:transform .25s linear;cursor:pointer";
      node.textContent = "🛷";
      sleighRef.current = node;
      markerRef.current = new maplibregl.Marker({ element: node }).setLngLat([0, 90]).addTo(map);
      setLoaded(true);
    });
    map.on("error", () => { /* non-fatal tile/style errors are handled per-source above */ });
    return () => { map.remove(); mapRef.current = null; markerRef.current = null; };
  }, [schedule]);

  // Update marker + route state
  useEffect(() => {
    const map = mapRef.current; if (!loaded || !map) return;
    markerRef.current?.setLngLat([state.position.lon, state.position.lat]);
    if (sleighRef.current) sleighRef.current.style.transform = `scaleX(${state.bearing > 180 ? -1 : 1})`;
    if (lastVisited.current !== state.visited) {
      lastVisited.current = state.visited;
      (map.getSource("route-done") as GeoJSONSource).setData(routeLines(schedule, "visited", state.visited) as never);
      (map.getSource("route-todo") as GeoJSONSource).setData(routeLines(schedule, "upcoming", state.visited) as never);
      const stopsSrc = map.getSource("stops") as GeoJSONSource;
      stopsSrc.setData({ type: "FeatureCollection", features: schedule.stops.map((s) => ({ type: "Feature", properties: { id: s.dest.id, name: s.dest.name, index: s.index, featured: !!s.dest.featured, visited: s.index < state.visited }, geometry: { type: "Point", coordinates: [s.dest.lon, s.dest.lat] } })) } as never);
    }
    if (follow) map.easeTo({ center: [state.position.lon, state.position.lat], duration: 600, easing: (t) => t });
  }, [state, loaded, follow, schedule]);

  useEffect(() => {
    const map = mapRef.current; if (!loaded || !map || !focusId) return;
    const s = schedule.stops.find((x) => x.dest.id === focusId); if (!s) return;
    map.flyTo({ center: [s.dest.lon, s.dest.lat], zoom: Math.max(map.getZoom(), 4.5), duration: 1400 });
  }, [focusId, loaded, schedule]);

  return (
    <div className="relative h-full w-full">
      <div ref={el} className="absolute inset-0" />
      {!loaded && !error && <div className="absolute inset-0 grid place-items-center text-sm text-[var(--mute)]">Loading map…</div>}
      {error && <div className="absolute left-3 bottom-8 right-3 rounded bg-[var(--navy-800)] px-3 py-2 text-xs text-[var(--gold)]">{error}</div>}
      <div className="pointer-events-none absolute left-3 bottom-8 hidden rounded bg-[var(--navy-900)]/90 px-3 py-2 text-xs sm:block">
        <div><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#1f8a4c]" />Visited</div>
        <div><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#c8102e]" />Upcoming</div>
        <div><span className="mr-1 inline-block h-[2px] w-3 bg-[#d4af37] align-middle" />Route flown</div>
      </div>
    </div>
  );
}
