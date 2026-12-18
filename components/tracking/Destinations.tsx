"use client";
import { useEffect, useMemo, useState } from "react";
import { Search, Star } from "lucide-react";
import type { Schedule, TrackingState } from "@/lib/tracking/types";
import { haversineKm } from "@/lib/geo/geo";
import { formatDuration, formatLocalTime } from "@/lib/geo/time";

const KEY = "scc.follow.v1";

export default function Destinations({ schedule, state, onFocus }: { schedule: Schedule; state: TrackingState; onFocus: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [followed, setFollowed] = useState<string[]>([]);
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); if (Array.isArray(v)) setFollowed(v.filter((x) => typeof x === "string")); } catch { /* ignore */ } }, []);
  const toggle = (id: string) => setFollowed((f) => { const n = f.includes(id) ? f.filter((x) => x !== id) : [...f, id]; try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* ignore */ } return n; });

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return schedule.stops.filter((s) => !t || `${s.dest.name} ${s.dest.country}`.toLowerCase().includes(t))
      .sort((a, b) => Number(followed.includes(b.dest.id)) - Number(followed.includes(a.dest.id)) || Number(!!b.dest.featured) - Number(!!a.dest.featured) || a.arrivalMs - b.arrivalMs);
  }, [q, schedule, followed]);

  return (
    <section className="card p-4" aria-label="Destinations">
      <h2 className="mb-2 text-sm font-semibold">Destinations</h2>
      <label className="relative mb-3 block">
        <span className="sr-only">Search destinations</span>
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-[var(--mute)]" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a city or country" className="w-full rounded-lg border border-[var(--navy-700)] bg-[var(--navy-800)] py-2 pl-8 pr-3 text-sm outline-none focus:border-[var(--gold)]" />
      </label>
      <ul className="space-y-2">
        {list.map((s) => {
          const visited = state.nowMs >= s.arrivalMs;
          const f = followed.includes(s.dest.id);
          return (
            <li key={s.dest.id} className="rounded-lg bg-[var(--navy-800)] p-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <button className="text-left" onClick={() => onFocus(s.dest.id)}>
                  <div className="font-medium">{s.dest.name}{s.dest.featured && <span className="ml-2 rounded bg-[var(--red)] px-1.5 py-0.5 text-[10px]">FEATURED</span>}</div>
                  <div className="text-[11px] text-[var(--mute)]">{s.dest.country}</div>
                </button>
                <button onClick={() => toggle(s.dest.id)} aria-pressed={f} aria-label={f ? `Unfollow ${s.dest.name}` : `Follow ${s.dest.name}`}>
                  <Star className={`h-4 w-4 ${f ? "fill-[var(--gold)] text-[var(--gold)]" : "text-[var(--mute)]"}`} />
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[12px]">
                <div><span className="label">Local time </span>{formatLocalTime(state.nowMs, s.dest.tz)}</div>
                <div><span className="label">Distance </span>{Math.round(haversineKm(state.position, s.dest)).toLocaleString()} km</div>
                <div><span className="label">Status </span>{visited ? "Visited" : "Upcoming"}</div>
                <div><span className="label">{visited ? "Visited at " : "In "}</span>{visited ? formatLocalTime(s.arrivalMs, s.dest.tz) : formatDuration(s.arrivalMs - state.nowMs)}</div>
                {!visited && <div className="col-span-2 text-[var(--mute)]">Simulated window: {formatLocalTime(s.arrivalMs - 15 * 60_000, s.dest.tz, { weekday: undefined })}–{formatLocalTime(s.arrivalMs + 15 * 60_000, s.dest.tz, { weekday: undefined })} local (estimate only)</div>}
              </div>
            </li>
          );
        })}
        {list.length === 0 && <li className="text-sm text-[var(--mute)]">No matching destinations. Only the {schedule.stops.length} route cities are searchable for now.</li>}
      </ul>
    </section>
  );
}
