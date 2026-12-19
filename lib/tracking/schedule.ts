import { DESTINATIONS, NORTH_POLE, type Destination } from "@/lib/data/destinations";
import { haversineKm } from "@/lib/geo/geo";
import { localToUtcMs } from "@/lib/geo/time";
import type { Schedule, ScheduledStop } from "./types";

const MIN_GAP_MS = 8 * 60_000; // minimum time between consecutive arrivals
const DWELL_MS = 3 * 60_000; // time spent at a destination
const MAX_CRUISE_KMH = 12_000; // keeps same-timezone hops from being absurdly fast
const POLE_LEAD_MS = 2 * 3600_000; // pole -> first stop
const RETURN_MS = 2.5 * 3600_000; // last stop -> pole
const LOCAL_ARRIVAL_HOUR = 2; // 02:00 local on Dec 25

/**
 * Deterministic schedule: Santa reaches each destination at 02:00 local time on
 * Dec 25 (kids asleep), with a minimum gap so same-timezone cities stay ordered.
 */
export function buildSchedule(year: number, dests: Destination[] = DESTINATIONS): Schedule {
  const stops: ScheduledStop[] = [];
  let prevArrival = -Infinity;
  let prev: { lat: number; lon: number } = NORTH_POLE;
  let totalKm = 0;
  dests.forEach((dest, index) => {
    const local = localToUtcMs(year, 12, 25, LOCAL_ARRIVAL_HOUR, 0, dest.tz);
    const distFromPrevKm = haversineKm(prev, dest);
    const gapMs = Math.max(MIN_GAP_MS, DWELL_MS + (distFromPrevKm / MAX_CRUISE_KMH) * 3600_000);
    const arrivalMs = Math.max(local, prevArrival + gapMs);
    totalKm += distFromPrevKm;
    stops.push({ index, dest, arrivalMs, departMs: arrivalMs + DWELL_MS, distFromPrevKm });
    prevArrival = arrivalMs;
    prev = dest;
  });
  const last = stops[stops.length - 1];
  totalKm += haversineKm(last.dest, NORTH_POLE);
  return {
    year,
    departPoleMs: stops[0].arrivalMs - POLE_LEAD_MS,
    stops,
    returnDepartMs: last.departMs,
    returnArriveMs: last.departMs + RETURN_MS,
    totalKm,
  };
}

export interface TourStop { dest: Destination; targetMs: number }
export interface TourOptions { minGapMs: number; dwellMs: number; cruiseKmh: number }
export const DEFAULT_TOUR: TourOptions = { minGapMs: 12_000, dwellMs: 5_000, cruiseKmh: 30_000 };

/**
 * City-to-city tour: stops arrive at their wave target time, but never faster than the sleigh's
 * cruise speed allows (so the sleigh can lag the wave in dense regions, never teleport).
 */
export function buildTourSchedule(year: number, tour: TourStop[], opts: TourOptions = DEFAULT_TOUR): Schedule {
  const stops: ScheduledStop[] = [];
  let prevArrival = -Infinity;
  let prev: { lat: number; lon: number } = NORTH_POLE;
  let totalKm = 0;
  tour.forEach(({ dest, targetMs }, index) => {
    const distFromPrevKm = haversineKm(prev, dest);
    const gapMs = Math.max(opts.minGapMs, opts.dwellMs + (distFromPrevKm / opts.cruiseKmh) * 3600_000);
    const arrivalMs = Math.max(targetMs, prevArrival + gapMs);
    totalKm += distFromPrevKm;
    stops.push({ index, dest, arrivalMs, departMs: arrivalMs + opts.dwellMs, distFromPrevKm });
    prevArrival = arrivalMs; prev = dest;
  });
  const last = stops[stops.length - 1];
  totalKm += haversineKm(last.dest, NORTH_POLE);
  return { year, departPoleMs: stops[0].arrivalMs - POLE_LEAD_MS, stops, returnDepartMs: last.departMs, returnArriveMs: last.departMs + RETURN_MS, totalKm };
}
