"use client";
import { useEffect, useMemo, useState, useCallback } from "react";
import { createSimulationProvider } from "@/lib/providers/simulation";
import type { TrackingState } from "@/lib/tracking/types";

export const MISSION_YEAR = 2026;
export type ClockMode = "live" | "demo";
const KEY = "scc.clock.v1";
interface Saved { mode: ClockMode; speed: number; anchorSim: number; anchorReal: number }

function load(): Saved | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Saved;
    if (!["live", "demo"].includes(v.mode) || !Number.isFinite(v.speed) || !Number.isFinite(v.anchorSim) || !Number.isFinite(v.anchorReal)) return null;
    return v;
  } catch { return null; }
}

export function useTracking() {
  const provider = useMemo(() => createSimulationProvider(MISSION_YEAR), []);
  const schedule = provider.getSchedule();
  const [clock, setClock] = useState<Saved>({ mode: "live", speed: 1, anchorSim: 0, anchorReal: 0 });
  const [ready, setReady] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => { const s = load(); if (s) setClock(s); setReady(true); }, []);
  useEffect(() => { const id = setInterval(() => setTick((n) => n + 1), 250); return () => clearInterval(id); }, []);

  const persist = useCallback((c: Saved) => {
    setClock(c);
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* storage unavailable: keep in memory */ }
  }, []);

  const nowMs = useMemo(() => {
    void tick;
    const real = Date.now();
    return clock.mode === "live" ? real : clock.anchorSim + (real - clock.anchorReal) * clock.speed;
  }, [clock, tick]);

  const state: TrackingState = useMemo(() => provider.getState(nowMs), [provider, nowMs]);

  const startLive = useCallback(() => persist({ mode: "live", speed: 1, anchorSim: 0, anchorReal: 0 }), [persist]);
  /** Demo: jump to a point in the mission and run at `speed`x. */
  const startDemo = useCallback((speed: number, simStartMs?: number) =>
    persist({ mode: "demo", speed, anchorSim: simStartMs ?? schedule.departPoleMs - 60_000, anchorReal: Date.now() }), [persist, schedule]);
  const setSpeed = useCallback((speed: number) => persist({ mode: "demo", speed, anchorSim: nowMs, anchorReal: Date.now() }), [persist, nowMs]);
  const jumpTo = useCallback((simMs: number) => persist({ mode: "demo", speed: clock.mode === "demo" ? clock.speed : 600, anchorSim: simMs, anchorReal: Date.now() }), [persist, clock]);

  return { provider, schedule, state, nowMs, clock, ready, startLive, startDemo, setSpeed, jumpTo };
}
