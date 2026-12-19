import { DESTINATIONS, type Destination } from "@/lib/data/destinations";
import { countryName, tzFor } from "@/lib/data/cities";
import { makeWaveTimer, type CityRow } from "@/lib/data/cityTimes";
import { haversineKm, type LatLon } from "@/lib/geo/geo";
import type { TourStop } from "./schedule";

const CHUNK = 60; // cities per nearest-neighbour window (tuned: -20% distance vs 20, avg lag 27 min behind the wave)

/**
 * City-to-city tour: the `n` biggest cities plus the original hub cities, ordered by wave time,
 * then reordered nearest-neighbour inside small time windows so the sleigh hops between nearby cities.
 */
export function planTour(rows: CityRow[], year: number, n = 1000): TourStop[] {
  const timer = makeWaveTimer(year);
  const hubs: TourStop[] = DESTINATIONS.map((dest) => ({ dest, targetMs: timer(dest.lat, dest.lon, dest.tz) }));
  const cands: TourStop[] = [];
  for (const [name, cc, lat, lon] of rows.slice(0, n)) {
    if (hubs.some((h) => haversineKm(h.dest, { lat, lon }) < 25)) continue;
    const tz = tzFor(lat, lon);
    const dest: Destination = { id: `${name}|${cc}|${lat}|${lon}`, name, country: countryName(cc), lat, lon, tz };
    cands.push({ dest, targetMs: timer(lat, lon, tz) });
  }
  const all = [...hubs, ...cands].sort((a, b) => a.targetMs - b.targetMs || a.dest.id.localeCompare(b.dest.id));
  const out: TourStop[] = [];
  let prev: LatLon | null = null;
  for (let i = 0; i < all.length; i += CHUNK) {
    const chunk = all.slice(i, i + CHUNK);
    while (chunk.length) {
      let bi = 0;
      if (prev) { let bd = Infinity; chunk.forEach((c, k) => { const d = haversineKm(prev as LatLon, c.dest); if (d < bd) { bd = d; bi = k; } }); }
      const [c] = chunk.splice(bi, 1);
      out.push(c); prev = c.dest;
    }
  }
  return out;
}
