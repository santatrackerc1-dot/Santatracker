"use client";
import { useEffect, useMemo, useState } from "react";
import { Search, Star } from "lucide-react";
import type { Schedule, TrackingState } from "@/lib/tracking/types";
import { haversineKm } from "@/lib/geo/geo";
import { formatDuration, formatLocalTime, localToUtcMs } from "@/lib/geo/time";
import { loadCities, searchCities, type City } from "@/lib/data/cities";
import { MISSION_YEAR } from "@/hooks/useTracking";

const KEY = "scc.follow.v2";
export interface FocusPoint { lat: number; lon: number; label: string }

export default function Destinations({ schedule, state, onFocus }: { schedule: Schedule; state: TrackingState; onFocus: (p: FocusPoint) => void }) {
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState<Awaited<ReturnType<typeof loadCities>> | null>(null);
  const [err, setErr] = useState(false);
  const [followed, setFollowed] = useState<City[]>([]);

  useEffect(() => { loadCities().then(setIdx).catch(() => setErr(true)); }, []);
  useEffect(() => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); if (Array.isArray(v)) setFollowed(v.filter((c) => c && typeof c.key === "string" && typeof c.tz === "string")); } catch { /* ignore */ } }, []);
  const save = (n: City[]) => { setFollowed(n); try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* ignore */ } };
  const toggle = (c: City) => save(followed.some((f) => f.key === c.key) ? followed.filter((f) => f.key !== c.key) : [...followed, c]);

  const stopById = useMemo(() => new Map(schedule.stops.map((x) => [x.dest.id, x])), [schedule]);
  const routeCities = useMemo<City[]>(() => schedule.stops.filter((s) => s.dest.featured).map((s) => ({ key: `route|${s.dest.id}`, name: s.dest.name, cc: "", country: s.dest.country, lat: s.dest.lat, lon: s.dest.lon, pop: 0, tz: s.dest.tz, featured: s.dest.featured, routeStopId: s.dest.id })), [schedule]);
  const results = useMemo(() => (idx && q.trim().length >= 2 ? searchCities(idx, q) : null), [idx, q]);
  const list = results ?? [...followed, ...routeCities.filter((r) => r.featured && !followed.some((f) => f.key === r.key))];

  const arrivalFor = (c: City) => {
    const stop = stopById.get(c.routeStopId ?? c.key) ?? null;
    return stop ? { ms: stop.arrivalMs, exact: true } : { ms: localToUtcMs(MISSION_YEAR, 12, 25, 2, 0, c.tz), exact: false };
  };

  return (
    <section className="card p-4" aria-label="Destinations">
      <h2 className="mb-2 text-sm font-semibold">Find your city {idx && <span className="font-normal text-[var(--mute)]">· {idx.rows.length.toLocaleString()} cities</span>}</h2>
      <label className="relative mb-3 block">
        <span className="sr-only">Search cities</span>
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-[var(--mute)]" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search any city or country (e.g. Ponce, Lagos, Osaka)" className="w-full rounded-lg border border-[var(--navy-700)] bg-[var(--navy-800)] py-2 pl-8 pr-3 text-sm outline-none focus:border-[var(--gold)]" />
      </label>
      {err && <p className="mb-2 text-xs text-[var(--gold)]">City database failed to load. Check your connection and reload; route cities still work.</p>}
      {!idx && !err && <p className="mb-2 text-xs text-[var(--mute)]">Loading city database…</p>}
      {!results && <p className="mb-2 text-[11px] text-[var(--mute)]">Showing followed cities and featured destinations. Type 2+ letters to search.</p>}
      <ul className="space-y-2">
        {list.map((c) => {
          const a = arrivalFor(c); const visited = state.nowMs >= a.ms; const f = followed.some((x) => x.key === c.key);
          return (
            <li key={c.key} className="rounded-lg bg-[var(--navy-800)] p-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <button className="text-left" onClick={() => onFocus({ lat: c.lat, lon: c.lon, label: c.name })}>
                  <div className="font-medium">{c.name}{c.featured && <span className="ml-2 rounded bg-[var(--red)] px-1.5 py-0.5 text-[10px]">FEATURED</span>}</div>
                  <div className="text-[11px] text-[var(--mute)]">{c.country}{c.pop ? ` · pop. ${c.pop.toLocaleString()}` : ""}</div>
                </button>
                <button onClick={() => toggle(c)} aria-pressed={f} aria-label={f ? `Unfollow ${c.name}` : `Follow ${c.name}`}><Star className={`h-4 w-4 ${f ? "fill-[var(--gold)] text-[var(--gold)]" : "text-[var(--mute)]"}`} /></button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[12px]">
                <div><span className="label">Local time </span>{formatLocalTime(state.nowMs, c.tz)}</div>
                <div><span className="label">Santa is </span>{Math.round(haversineKm(state.position, c)).toLocaleString()} km away</div>
                <div><span className="label">Status </span>{visited ? "Visited" : "Upcoming"}</div>
                <div><span className="label">{visited ? "Visited at " : "Arrives in "}</span>{visited ? formatLocalTime(a.ms, c.tz) : formatDuration(a.ms - state.nowMs)}</div>
                {!visited && <div className="col-span-2 text-[var(--mute)]">Estimate: about {formatLocalTime(a.ms, c.tz, { weekday: undefined })} local on Dec 25 ({a.exact ? "on Santa's simulated sleigh route" : "simulated 2:00 AM local rule"}). Not a real prediction.</div>}
              </div>
            </li>
          );
        })}
        {results && results.length === 0 && <li className="text-sm text-[var(--mute)]">No cities found for “{q}”.</li>}
      </ul>
    </section>
  );
}
