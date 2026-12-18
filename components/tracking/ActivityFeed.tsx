"use client";
import type { TrackingEvent } from "@/lib/tracking/types";

export default function ActivityFeed({ events, nowMs }: { events: TrackingEvent[]; nowMs: number }) {
  const recent = [...events].reverse().slice(0, 40);
  return (
    <section className="card p-4" aria-label="Activity feed">
      <h2 className="mb-2 text-sm font-semibold">Mission activity</h2>
      {recent.length === 0 && <p className="text-sm text-[var(--mute)]">No events yet. Mission has not started.</p>}
      <ol className="space-y-2">
        {recent.map((e) => (
          <li key={e.id} className="flex gap-2 text-sm">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: e.type === "arrival" ? "var(--green)" : e.type === "complete" ? "var(--gold)" : "var(--red)" }} />
            <div>
              <div>{e.message}</div>
              <div className="text-[11px] text-[var(--mute)]">{new Date(e.atMs).toISOString().slice(11, 16)} UTC · {Math.max(0, Math.round((nowMs - e.atMs) / 60000))} min ago · simulated</div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
