import { localToUtcMs, tzOffsetMs } from "@/lib/geo/time";
import { tzFor } from "./cities";

export type CityRow = [string, string, number, number, number];
export interface CityData {
  rows: CityRow[];
  times: Float64Array; // simulated delivery instant (UTC ms) per row
  order: Uint32Array; // row indices sorted by delivery time
  sorted: Float64Array; // times in ascending order (parallel to `order`)
}

/**
 * Simulated delivery time for every city: 02:00 local clock time in its timezone, shifted by
 * the city's longitude offset from the zone's central meridian (eastern cities first, like a
 * sunrise wave moving west). Clamped to the mission window. Deterministic; NOT official.
 */
/** Unclamped wave time for a place: 02:00 local clock +/- longitude offset from its zone's central meridian. */
export function makeWaveTimer(year: number): (lat: number, lon: number, tz: string) => number {
  const zones = new Map<string, { base: number; centralLon: number }>();
  return (lat, lon, tz) => {
    let z = zones.get(tz);
    if (!z) {
      z = { base: localToUtcMs(year, 12, 25, 2, 0, tz), centralLon: (tzOffsetMs(Date.UTC(year, 11, 25, 12), tz) / 3600_000) * 15 };
      zones.set(tz, z);
    }
    const dLon = ((z.centralLon - lon + 540) % 360) - 180; // wrapped to [-180, 180)
    return z.base + Math.max(-3, Math.min(3, dLon / 15)) * 3600_000;
  };
}

export function computeCityData(rows: CityRow[], year: number, startMs: number, endMs: number): CityData {
  const timer = makeWaveTimer(year);
  const times = new Float64Array(rows.length);
  for (let i = 0; i < rows.length; i++) {
    const [, , lat, lon] = rows[i];
    times[i] = Math.min(endMs - 1, Math.max(startMs + 1, timer(lat, lon, tzFor(lat, lon))));
  }
  const order = Uint32Array.from({ length: rows.length }, (_, i) => i).sort((a, b) => times[a] - times[b] || a - b);
  const sorted = Float64Array.from(order, (i) => times[i]);
  return { rows, times, order, sorted };
}

/** Number of cities delivered at or before `ms` (binary search). */
export function deliveredCount(d: CityData, ms: number): number {
  let lo = 0, hi = d.sorted.length;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (d.sorted[mid] <= ms) lo = mid + 1; else hi = mid; }
  return lo;
}
