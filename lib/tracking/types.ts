import type { LatLon } from "@/lib/geo/geo";
import type { Destination } from "@/lib/data/destinations";

/** 1 = official data, 2 = independently calculated, 3 = simulated. */
export type TrackingSource = "official" | "calculated" | "simulated";
export type MissionStatus = "preflight" | "en-route" | "at-destination" | "returning" | "complete";

export interface ScheduledStop {
  index: number;
  dest: Destination;
  arrivalMs: number; // UTC
  departMs: number; // UTC
  distFromPrevKm: number;
}

export interface Schedule {
  year: number;
  departPoleMs: number;
  stops: ScheduledStop[];
  returnDepartMs: number; // leaving last stop
  returnArriveMs: number; // back at the pole
  totalKm: number;
}

export interface TrackingEvent {
  id: string; // stable, used for duplicate prevention
  atMs: number;
  type: "departure" | "arrival" | "region" | "milestone" | "complete";
  message: string;
  source: TrackingSource;
}

export interface TrackingState {
  nowMs: number;
  status: MissionStatus;
  position: LatLon;
  bearing: number;
  currentStop: ScheduledStop | null; // set while dwelling
  nextStop: ScheduledStop | null;
  visited: number;
  remaining: number;
  total: number;
  traveledKm: number;
  remainingKm: number;
  totalKm: number;
  elapsedMs: number;
  speedKmh: number;
  source: TrackingSource;
  events: TrackingEvent[];
}

export interface TrackingProvider {
  readonly id: string;
  readonly label: string;
  readonly source: TrackingSource;
  getSchedule(): Schedule;
  getState(nowMs: number): TrackingState;
}
