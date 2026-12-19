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
import { countryName } from "@/lib/data/cities";
import type { CityData } from "@/lib/data/cityTimes";

export interface MapFocus { lat: number; lon: number; label: string; n: number }
interface Props { schedule: Schedule; state: TrackingState; follow: boolean; focus?: MapFocus | null; cityData?: CityData | null; onSelectStop?: (id: string) => void }

const clampLat = (lat: number) => Math.max(-84, Math.min(84, lat));
const EMPTY = { type: "FeatureCollection", features: [] } as const;

/** Natural Earth polygons that cross the date line (e.g. Russia, Fiji) come with lon jumping +-180; make rings continuous. Antarctica is dropped (not drawable in Mercator). */
function unwrapRing(ring: number[][]): number[][] {
  let off = 0; let prev = ring[0][0];
  return ring.map(([lon, lat]) => { if (lon - prev > 180) off -= 360; else if (lon - prev < -180) off += 360; prev = lon; return [lon + off, lat]; });
}
function unwrapCountries(fc: GeoJSON.FeatureCollection): GeoJSON.FeatureCollection {
  const features = fc.features.filter((f) => (f.properties as { name?: string } | null)?.name !== "Antarctica").map((f) => {
    const g = f.geometry;
    if (g.type === "Polygon") return { ...f, geometry: { ...g, coordinates: g.coordinates.map(unwrapRing) } };
    if (g.type === "MultiPolygon") return { ...f, geometry: { ...g, coordinates: g.coordinates.map((p) => p.map(unwrapRing)) } };
    return f;
  });
  return { ...fc, features } as GeoJSON.FeatureCollection;
}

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

export default function SantaMap({ schedule, state, follow, focus, cityData, onSelectStop }: Props) {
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
        const countries = unwrapCountries(feature(topo, topo.objects.countries as never) as unknown as GeoJSON.FeatureCollection);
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

      map.addSource("focus", { type: "geojson", data: EMPTY as never });
      map.addLayer({ id: "focus-ring", type: "circle", source: "focus", paint: { "circle-radius": 11, "circle-color": "rgba(212,175,55,0.15)", "circle-stroke-color": "#d4af37", "circle-stroke-width": 2 } });

      const outer = document.createElement("div"); // MapLibre owns outer's transform; never style it
      const node = document.createElement("div");
      node.setAttribute("role", "img"); node.setAttribute("aria-label", "Santa's sleigh");
      node.style.cssText = "font-size:30px;line-height:1;filter:drop-shadow(0 0 6px #d4af37);transition:transform .25s linear;cursor:pointer";
      node.textContent = "🛷";
      outer.appendChild(node);
      sleighRef.current = node;
      markerRef.current = new maplibregl.Marker({ element: outer }).setLngLat([0, 84]).addTo(map);
      setLoaded(true);
    });
    map.on("error", (ev) => { console.warn("[map]", ev.error?.message ?? ev); });
    return () => { map.remove(); mapRef.current = null; markerRef.current = null; };
  }, [schedule]);

  // Update marker + route state
  useEffect(() => {
    const map = mapRef.current; if (!loaded || !map) return;
    markerRef.current?.setLngLat([state.position.lon, clampLat(state.position.lat)]);
    if (sleighRef.current) sleighRef.current.style.transform = `scaleX(${state.bearing > 180 ? -1 : 1})`;
    if (lastVisited.current !== state.visited) {
      lastVisited.current = state.visited;
      (map.getSource("route-done") as GeoJSONSource).setData(routeLines(schedule, "visited", state.visited) as never);
      (map.getSource("route-todo") as GeoJSONSource).setData(routeLines(schedule, "upcoming", state.visited) as never);
      const stopsSrc = map.getSource("stops") as GeoJSONSource;
      stopsSrc.setData({ type: "FeatureCollection", features: schedule.stops.map((s) => ({ type: "Feature", properties: { id: s.dest.id, name: s.dest.name, index: s.index, featured: !!s.dest.featured, visited: s.index < state.visited }, geometry: { type: "Point", coordinates: [s.dest.lon, s.dest.lat] } })) } as never);
    }
    if (follow) map.easeTo({ center: [state.position.lon, clampLat(state.position.lat)], duration: 600, easing: (t) => t });
  }, [state, loaded, follow, schedule]);

  // All ~66k cities: gray until Santa's simulated delivery wave reaches them, then green.
  const doneRef = useRef(-1);
  useEffect(() => {
    const map = mapRef.current; if (!loaded || !map || !cityData) return;
    if (!map.getSource("cities")) {
      const fc = { type: "FeatureCollection", features: cityData.rows.map((r, i) => ({ type: "Feature", properties: { n: r[0], c: r[1], t: cityData.times[i] }, geometry: { type: "Point", coordinates: [r[3], r[2]] } })) };
      map.addSource("cities", { type: "geojson", data: fc as never });
      const radius = ["interpolate", ["linear"], ["zoom"], 0, 0.5, 2, 0.9, 3, 1.4, 6, 3, 9, 4.5] as never;
      const common = { type: "circle", source: "cities", minzoom: 0 } as const;
      map.addLayer({ ...common, id: "cities-todo", filter: [">", ["get", "t"], 0], paint: { "circle-radius": radius, "circle-color": "#8fa0c4", "circle-opacity": 0.6 } }, "stops");
      map.addLayer({ ...common, id: "cities-done", filter: ["<=", ["get", "t"], 0], paint: { "circle-radius": radius, "circle-color": "#34c27a", "circle-opacity": 0.85 } }, "stops");
      const pop = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 8 });
      for (const id of ["cities-todo", "cities-done"]) {
        map.on("mouseenter", id, (e) => { map.getCanvas().style.cursor = "pointer"; const f = e.features?.[0]; if (f) pop.setLngLat((f.geometry as GeoJSON.Point).coordinates as [number, number]).setText(`${f.properties?.n}, ${countryName(String(f.properties?.c))}`).addTo(map); });
        map.on("mouseleave", id, () => { map.getCanvas().style.cursor = ""; pop.remove(); });
      }
      doneRef.current = -1;
    }
    // Re-filter at most every 3 s of mission time (filters re-evaluate 66k points).
    const bucket = Math.floor(state.nowMs / 3000);
    if (doneRef.current !== bucket) {
      doneRef.current = bucket;
      map.setFilter("cities-todo", [">", ["get", "t"], state.nowMs]);
      map.setFilter("cities-done", ["<=", ["get", "t"], state.nowMs]);
    }
  }, [cityData, loaded, state.nowMs]);

  useEffect(() => {
    const map = mapRef.current; if (!loaded || !map || !focus) return;
    const src = map.getSource("focus") as GeoJSONSource | undefined;
    src?.setData({ type: "FeatureCollection", features: [{ type: "Feature", properties: { label: focus.label }, geometry: { type: "Point", coordinates: [focus.lon, focus.lat] } }] } as never);
    map.flyTo({ center: [focus.lon, clampLat(focus.lat)], zoom: Math.max(map.getZoom(), 5), duration: 1400 });
  }, [focus, loaded]);

  return (
    <div className="relative h-full w-full">
      <div ref={el} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }} />
      {!loaded && !error && <div className="absolute inset-0 grid place-items-center text-sm text-[var(--mute)]">Loading map…</div>}
      {error && <div className="absolute left-3 bottom-8 right-3 rounded bg-[var(--navy-800)] px-3 py-2 text-xs text-[var(--gold)]">{error}</div>}
      <div className="pointer-events-none absolute left-3 bottom-8 hidden rounded bg-[var(--navy-900)]/90 px-3 py-2 text-xs sm:block">
        <div><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#1f8a4c]" />Visited</div>
        <div><span className="mr-1 inline-block h-2 w-2 rounded-full bg-[#c8102e]" />Upcoming route stop</div>
        <div><span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[#34c27a]" />City delivered</div>
        <div><span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[#8fa0c4]" />City waiting</div>
        <div><span className="mr-1 inline-block h-[2px] w-3 bg-[#d4af37] align-middle" />Route flown</div>
      </div>
    </div>
  );
}
