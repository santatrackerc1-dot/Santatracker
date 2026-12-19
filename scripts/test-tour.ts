import assert from "node:assert/strict";
import fs from "node:fs";
import { createTourProvider } from "../lib/providers/tour";
import { haversineKm } from "../lib/geo/geo";
const rows = JSON.parse(fs.readFileSync("public/data/cities.json", "utf8"));
const p = createTourProvider(2026, rows); const s = p.getSchedule();
for (let i = 1; i < s.stops.length; i++) assert.ok(s.stops[i].arrivalMs > s.stops[i - 1].arrivalMs);
assert.ok(s.stops.length > 900, String(s.stops.length));
const ids = new Set(s.stops.map((x) => x.dest.id)); assert.equal(ids.size, s.stops.length, "unique stop ids");
assert.ok(s.stops.some((x) => x.dest.id === "san-juan"), "San Juan hub present");
let prev = p.getState(s.departPoleMs).position, maxStep = 0;
for (let ms = s.departPoleMs; ms <= s.returnArriveMs; ms += 5000) { const pos = p.getState(ms).position; maxStep = Math.max(maxStep, haversineKm(prev, pos)); prev = pos; }
console.log(`stops=${s.stops.length} totalKm=${Math.round(s.totalKm)} maxStep(5s)=${maxStep.toFixed(0)}km missionH=${((s.returnArriveMs - s.departPoleMs) / 3.6e6).toFixed(1)}`);
assert.ok(maxStep < 75 * 1.5 * 1.0 + 130, "no teleporting"); // 50,000 km/h * 5 s = 69 km
const mid = p.getState(s.stops[300].arrivalMs + 1); assert.equal(mid.visited, 301);
console.log("tour tests passed");
