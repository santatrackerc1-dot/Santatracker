import assert from "node:assert/strict";
import { haversineKm, interpolateGreatCircle, splitAtAntimeridian, normalizeLon } from "../lib/geo/geo";
import { localToUtcMs, tzOffsetMs } from "../lib/geo/time";
import { createSimulationProvider } from "../lib/providers/simulation";

let n = 0; const t = (name: string, fn: () => void) => { fn(); n++; console.log("ok -", name); };

t("haversine NYC-London ~5570km", () => {
  const d = haversineKm({ lat: 40.7128, lon: -74.006 }, { lat: 51.5074, lon: -0.1278 });
  assert.ok(Math.abs(d - 5570) < 25, String(d));
});
t("interpolation endpoints + midpoint on equator", () => {
  const m = interpolateGreatCircle({ lat: 0, lon: 0 }, { lat: 0, lon: 90 }, 0.5);
  assert.ok(Math.abs(m.lon - 45) < 1e-6 && Math.abs(m.lat) < 1e-6);
});
t("normalizeLon", () => { assert.equal(normalizeLon(190), -170); assert.equal(normalizeLon(-190), 170); });
t("antimeridian split yields 2 lines", () => {
  const lines = splitAtAntimeridian([[170, 0], [-170, 0]]);
  assert.equal(lines.length, 2); assert.equal(lines[0].at(-1)![0], 180); assert.equal(lines[1][0][0], -180);
});
t("tz offsets (Puerto Rico -4, Auckland +13 in Dec)", () => {
  const ms = Date.UTC(2026, 11, 25, 12);
  assert.equal(tzOffsetMs(ms, "America/Puerto_Rico"), -4 * 3600_000);
  assert.equal(tzOffsetMs(ms, "Pacific/Auckland"), 13 * 3600_000);
  assert.equal(localToUtcMs(2026, 12, 25, 2, 0, "America/Puerto_Rico"), Date.UTC(2026, 11, 25, 6));
});
const p = createSimulationProvider(2026); const s = p.getSchedule();
t("schedule strictly increasing arrivals", () => {
  for (let i = 1; i < s.stops.length; i++) assert.ok(s.stops[i].arrivalMs > s.stops[i - 1].arrivalMs, s.stops[i].dest.name);
});
t("San Juan arrives 06:00 UTC Dec 25 (02:00 local)", () => {
  const sj = s.stops.find((x) => x.dest.id === "san-juan")!;
  assert.equal(sj.arrivalMs, Date.UTC(2026, 11, 25, 6, 0));
});
t("no teleporting: 30s step stays under 150km (18,000 km/h) & sums to totalKm", () => {
  let prev = p.getState(s.departPoleMs).position, sum = 0, maxStep = 0;
  for (let ms = s.departPoleMs; ms <= s.returnArriveMs; ms += 30_000) {
    const pos = p.getState(ms).position; const d = haversineKm(prev, pos);
    sum += d; maxStep = Math.max(maxStep, d); prev = pos;
  }
  assert.ok(maxStep < 150, `max 30s step ${maxStep.toFixed(0)}km`);
  assert.ok(Math.abs(sum - s.totalKm) / s.totalKm < 0.02, `path ${sum.toFixed(0)} vs ${s.totalKm.toFixed(0)}`);
  console.log(`   total ${s.totalKm.toFixed(0)} km, max 30s step ${maxStep.toFixed(0)} km`);
});
t("states: preflight / complete / visited counters", () => {
  assert.equal(p.getState(s.departPoleMs - 1).status, "preflight");
  assert.equal(p.getState(s.returnArriveMs).status, "complete");
  const mid = p.getState(s.stops[10].arrivalMs + 1);
  assert.equal(mid.visited, 11); assert.equal(mid.remaining, s.stops.length - 11);
  assert.ok(mid.traveledKm + mid.remainingKm - s.totalKm < 1e-6);
});
t("events unique ids and time-ordered", () => {
  const ev = p.getState(s.returnArriveMs).events; const ids = new Set(ev.map((e) => e.id));
  assert.equal(ids.size, ev.length);
  for (let i = 1; i < ev.length; i++) assert.ok(ev[i].atMs >= ev[i - 1].atMs);
});
console.log(`\n${n} tests passed`);
