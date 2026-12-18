import { NORTH_POLE } from "@/lib/data/destinations";
import { bearingDeg, haversineKm, interpolateGreatCircle, type LatLon } from "@/lib/geo/geo";
import type { Schedule, TrackingEvent, TrackingSource, TrackingState } from "./types";

interface Leg { fromT: number; toT: number; from: LatLon; to: LatLon; km: number; kmBefore: number; toStopIndex: number | null }

/** Build the ordered list of moving legs (excluding dwell periods). */
export function buildLegs(s: Schedule): Leg[] {
  const legs: Leg[] = [];
  let prev: LatLon = NORTH_POLE, prevT = s.departPoleMs, km = 0;
  s.stops.forEach((st, i) => {
    const d = haversineKm(prev, st.dest);
    legs.push({ fromT: prevT, toT: st.arrivalMs, from: prev, to: st.dest, km: d, kmBefore: km, toStopIndex: i });
    km += d; prev = st.dest; prevT = st.departMs;
  });
  const d = haversineKm(prev, NORTH_POLE);
  legs.push({ fromT: prevT, toT: s.returnArriveMs, from: prev, to: NORTH_POLE, km: d, kmBefore: km, toStopIndex: null });
  return legs;
}

export function buildEvents(s: Schedule, source: TrackingSource): TrackingEvent[] {
  const ev: TrackingEvent[] = [
    { id: "departure", atMs: s.departPoleMs, type: "departure", message: "Santa departed the North Pole", source },
  ];
  const half = Math.floor(s.stops.length / 2);
  s.stops.forEach((st, i) => {
    ev.push({ id: `arrival-${st.dest.id}`, atMs: st.arrivalMs, type: "arrival", message: `Santa arrived in ${st.dest.name}, ${st.dest.country}`, source });
    if (i === half) ev.push({ id: "milestone-half", atMs: st.arrivalMs + 1, type: "milestone", message: "Halfway through the delivery route", source });
  });
  ev.push({ id: "complete", atMs: s.returnArriveMs, type: "complete", message: "Mission complete: Santa is back at the North Pole", source });
  return ev.sort((a, b) => a.atMs - b.atMs);
}

export function computeState(s: Schedule, legs: Leg[], allEvents: TrackingEvent[], nowMs: number, source: TrackingSource): TrackingState {
  const total = s.stops.length;
  const visited = s.stops.filter((st) => st.arrivalMs <= nowMs).length;
  const base = { nowMs, total, totalKm: s.totalKm, source, events: allEvents.filter((e) => e.atMs <= nowMs) };
  const nextStop = s.stops.find((st) => st.arrivalMs > nowMs) ?? null;

  if (nowMs < s.departPoleMs) {
    return { ...base, status: "preflight", position: { ...NORTH_POLE }, bearing: 0, currentStop: null, nextStop, visited: 0, remaining: total, traveledKm: 0, remainingKm: s.totalKm, elapsedMs: 0, speedKmh: 0 };
  }
  if (nowMs >= s.returnArriveMs) {
    return { ...base, status: "complete", position: { ...NORTH_POLE }, bearing: 0, currentStop: null, nextStop: null, visited: total, remaining: 0, traveledKm: s.totalKm, remainingKm: 0, elapsedMs: s.returnArriveMs - s.departPoleMs, speedKmh: 0 };
  }
  const elapsedMs = nowMs - s.departPoleMs;
  const dwell = s.stops.find((st) => nowMs >= st.arrivalMs && nowMs < st.departMs);
  if (dwell) {
    const km = legs[dwell.index].kmBefore + legs[dwell.index].km;
    const nxt = legs[dwell.index + 1];
    return { ...base, status: "at-destination", position: { lat: dwell.dest.lat, lon: dwell.dest.lon }, bearing: bearingDeg(dwell.dest, nxt.to), currentStop: dwell, nextStop: s.stops[dwell.index + 1] ?? null, visited, remaining: total - visited, traveledKm: km, remainingKm: s.totalKm - km, elapsedMs, speedKmh: 0 };
  }
  const leg = legs.find((l) => nowMs >= l.fromT && nowMs < l.toT)!;
  const f = (nowMs - leg.fromT) / (leg.toT - leg.fromT);
  const position = interpolateGreatCircle(leg.from, leg.to, f);
  const km = leg.kmBefore + leg.km * f;
  const speedKmh = leg.km / ((leg.toT - leg.fromT) / 3600_000);
  return { ...base, status: leg.toStopIndex === null ? "returning" : "en-route", position, bearing: bearingDeg(position, leg.to), currentStop: null, nextStop, visited, remaining: total - visited, traveledKm: km, remainingKm: s.totalKm - km, elapsedMs, speedKmh };
}
