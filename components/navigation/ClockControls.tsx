"use client";
import { Radio, FastForward } from "lucide-react";
import type { ClockMode } from "@/hooks/useTracking";

const SPEEDS = [1, 60, 600, 3600];
interface Props { mode: ClockMode; speed: number; onLive: () => void; onDemo: (speed: number) => void; onSpeed: (s: number) => void }

export default function ClockControls({ mode, speed, onLive, onDemo, onSpeed }: Props) {
  const btn = (active: boolean) => `rounded-md px-2.5 py-1 text-xs font-medium border ${active ? "border-[var(--gold)] text-[var(--gold)]" : "border-[var(--navy-700)] text-[var(--ink)]"}`;
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Clock controls">
      <button className={btn(mode === "live")} onClick={onLive}><Radio className="mr-1 inline h-3 w-3" />Real time</button>
      <button className={btn(mode === "demo")} onClick={() => onDemo(speed > 1 ? speed : 600)}><FastForward className="mr-1 inline h-3 w-3" />Demo replay</button>
      {mode === "demo" && SPEEDS.map((s) => (<button key={s} className={btn(speed === s)} onClick={() => onSpeed(s)} aria-label={`Speed ${s}x`}>{s}x</button>))}
    </div>
  );
}
