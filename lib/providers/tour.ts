import type { CityRow } from "@/lib/data/cityTimes";
import { buildEvents, buildLegs, computeState } from "@/lib/tracking/engine";
import { buildTourSchedule, DEFAULT_TOUR } from "@/lib/tracking/schedule";
import { planTour } from "@/lib/tracking/tour";
import type { TrackingProvider } from "@/lib/tracking/types";

export const TOUR_CITIES = 1000;
export const TOUR_CRUISE_KMH = 50_000;

/** Deterministic city-to-city simulation. NOT official NORAD data. */
export function createTourProvider(year: number, rows: CityRow[]): TrackingProvider {
  const schedule = buildTourSchedule(year, planTour(rows, year, TOUR_CITIES), { ...DEFAULT_TOUR, cruiseKmh: TOUR_CRUISE_KMH });
  const legs = buildLegs(schedule);
  const events = buildEvents(schedule, "simulated");
  return {
    id: "simulation-tour",
    label: "Independent city-to-city simulation (not official NORAD data)",
    source: "simulated",
    getSchedule: () => schedule,
    getState: (nowMs) => computeState(schedule, legs, events, nowMs, "simulated"),
  };
}
