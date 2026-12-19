import { countryName } from "@/lib/data/cities";
import { deliveredCount, type CityData } from "@/lib/data/cityTimes";
import type { TrackingEvent } from "./types";

const BUCKET_MS = 15 * 60_000;

/** Feed events derived from the simulated city delivery wave. Ids are stable, so no duplicates. */
export function cityWaveEvents(d: CityData, nowMs: number, startMs: number, maxBuckets = 16): TrackingEvent[] {
  const ev: TrackingEvent[] = [];
  const lastBucket = Math.floor(nowMs / BUCKET_MS);
  for (let b = lastBucket; b > lastBucket - maxBuckets; b--) {
    const from = b * BUCKET_MS, to = Math.min(from + BUCKET_MS, nowMs);
    if (to <= startMs) break;
    const lo = deliveredCount(d, from), hi = deliveredCount(d, to);
    if (hi <= lo) continue;
    let top = d.order[lo];
    for (let k = lo; k < hi; k++) { const i = d.order[k]; if (d.rows[i][4] > d.rows[top][4]) top = i; }
    const r = d.rows[top];
    ev.push({ id: `wave-${b}`, atMs: to, type: "milestone", source: "simulated",
      message: `Delivery wave: ${(hi - lo).toLocaleString()} cities in 15 min (largest: ${r[0]}, ${countryName(r[1])})` });
  }
  return ev.sort((a, b) => a.atMs - b.atMs);
}
