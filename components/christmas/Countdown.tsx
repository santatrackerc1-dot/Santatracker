"use client";
import { useEffect, useState } from "react";
import { MISSION_YEAR } from "@/hooks/useTracking";

type Mode = { kind: "countdown"; ms: number } | { kind: "eve"; ms: number } | { kind: "day" } | { kind: "over" };

/** Uses the visitor's local timezone: new Date(y, m, d) is local midnight. */
export function christmasMode(now: Date, year = MISSION_YEAR): Mode {
  const xmas = new Date(year, 11, 25, 0, 0, 0).getTime();
  const eve = new Date(year, 11, 24, 0, 0, 0).getTime();
  const after = new Date(year, 11, 26, 0, 0, 0).getTime();
  const t = now.getTime();
  if (t >= after) return { kind: "over" };
  if (t >= xmas) return { kind: "day" };
  if (t >= eve) return { kind: "eve", ms: xmas - t };
  return { kind: "countdown", ms: xmas - t };
}

export default function Countdown() {
  const [mode, setMode] = useState<Mode | null>(null);
  useEffect(() => { const u = () => setMode(christmasMode(new Date())); u(); const id = setInterval(u, 1000); return () => clearInterval(id); }, []);
  if (!mode) return <div className="card p-4 h-[104px]" aria-hidden />;
  const title = mode.kind === "eve" ? "It's Christmas Eve! Santa is on the move" : mode.kind === "day" ? "Merry Christmas!" : mode.kind === "over" ? "Christmas has ended. See you next year!" : "Countdown to Christmas";
  const parts = "ms" in mode ? (() => { const s = Math.floor(mode.ms / 1000); return [["Days", Math.floor(s / 86400)], ["Hours", Math.floor((s % 86400) / 3600)], ["Min", Math.floor((s % 3600) / 60)], ["Sec", s % 60]] as const; })() : null;
  return (
    <section className="card p-4" aria-label="Christmas countdown">
      <div className="label mb-2">{title}</div>
      {parts && (
        <div className="grid grid-cols-4 gap-2 text-center" role="timer" aria-live="off">
          {parts.map(([k, v]) => (
            <div key={k} className="rounded-lg bg-[var(--navy-800)] py-2">
              <div className="text-2xl font-semibold tabular-nums">{String(v).padStart(2, "0")}</div>
              <div className="label">{k}</div>
            </div>
          ))}
        </div>
      )}
      <div className="mt-2 text-[11px] text-[var(--mute)]">Counts to midnight Dec 25 in your local time zone.</div>
    </section>
  );
}
