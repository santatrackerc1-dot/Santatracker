import { buildEvents, buildLegs, computeState } from "@/lib/tracking/engine";
import { buildSchedule } from "@/lib/tracking/schedule";
import type { TrackingProvider } from "@/lib/tracking/types";

/** Deterministic, clearly-labelled simulation. NOT official NORAD data. */
export function createSimulationProvider(year: number): TrackingProvider {
  const schedule = buildSchedule(year);
  const legs = buildLegs(schedule);
  const events = buildEvents(schedule, "simulated");
  return {
    id: "simulation",
    label: "Independent simulation (not official NORAD data)",
    source: "simulated",
    getSchedule: () => schedule,
    getState: (nowMs) => computeState(schedule, legs, events, nowMs, "simulated"),
  };
}
