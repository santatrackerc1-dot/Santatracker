"use client";
import type { Schedule, TrackingState } from "@/lib/tracking/types";
import { formatDuration } from "@/lib/geo/time";

const STATUS: Record<TrackingState["status"], string> = { preflight: "Pre-flight", "en-route": "En route", "at-destination": "Delivering", returning: "Returning home", complete: "Mission complete" };
const km = (n: number) => `${Math.round(n).toLocaleString()} km`;

export default function Dashboard({ state, schedule, cities }: { state: TrackingState; schedule: Schedule; cities?: { delivered: number; total: number } | null }) {
  const cur = state.currentStop ?? state.nextStop;
  const pct = Math.min(100, (state.traveledKm / state.totalKm) * 100);
  const rows: [string, string][] = [
    ["Status", STATUS[state.status]],
    ["Latitude", `${state.position.lat.toFixed(3)}°`],
    ["Longitude", `${state.position.lon.toFixed(3)}°`],
    [state.currentStop ? "Now at" : "Next stop", cur ? `${cur.dest.name}, ${cur.dest.country}` : "North Pole"],
    ["Speed", state.speedKmh ? `${Math.round(state.speedKmh).toLocaleString()} km/h` : "0 km/h"],
    ["Distance traveled", km(state.traveledKm)],
    ["Distance remaining", km(state.remainingKm)],
    ["Route stops visited", `${state.visited} / ${state.total}`],
    ["Cities delivered", cities ? `${cities.delivered.toLocaleString()} / ${cities.total.toLocaleString()}` : "Loading…"],
    ["Route stops remaining", String(state.remaining)],
    ["Flight duration", formatDuration(state.elapsedMs)],
    ["Last update", new Date(state.nowMs).toISOString().slice(11, 19) + " UTC"],
  ];
  return (
    <section className="card p-4" aria-label="Flight dashboard">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold">Flight dashboard</h2>
        <span className="rounded bg-[var(--navy-800)] px-2 py-0.5 text-[11px] text-[var(--gold)]">Source: simulated</span>
      </div>
      <div className="mb-3 h-2 overflow-hidden rounded bg-[var(--navy-800)]" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Mission progress">
        <div className="h-full bg-[var(--green)] transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        {rows.map(([k, v]) => (<div key={k}><dt className="label">{k}</dt><dd className="font-medium tabular-nums">{v}</dd></div>))}
      </dl>
      <p className="mt-3 text-[11px] text-[var(--mute)]">Distances are great-circle (haversine) sums along the planned route of {km(schedule.totalKm)}. Not official NORAD data.</p>
    </section>
  );
}
