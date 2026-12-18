"use client";
import { useState } from "react";
import { Crosshair, Gauge, ListChecks, MapPin, TriangleAlert } from "lucide-react";
import dynamic from "next/dynamic";
import { useTracking } from "@/hooks/useTracking";
import Dashboard from "@/components/dashboard/Dashboard";
import Countdown from "@/components/christmas/Countdown";
import Destinations, { type FocusPoint } from "@/components/tracking/Destinations";
import ActivityFeed from "@/components/tracking/ActivityFeed";
import ClockControls from "@/components/navigation/ClockControls";

const SantaMap = dynamic(() => import("@/components/map/SantaMap"), { ssr: false, loading: () => <div className="grid h-full place-items-center text-sm text-[var(--mute)]">Loading map…</div> });
type Tab = "dashboard" | "destinations" | "feed";
const TABS: { id: Tab; label: string; icon: typeof Gauge }[] = [
  { id: "dashboard", label: "Dashboard", icon: Gauge },
  { id: "destinations", label: "Find city", icon: MapPin },
  { id: "feed", label: "Activity", icon: ListChecks },
];

export default function Home() {
  const t = useTracking();
  const [tab, setTab] = useState<Tab>("dashboard");
  const [follow, setFollow] = useState(true);
  const [focus, setFocus] = useState<{ lat: number; lon: number; label: string; n: number } | null>(null);
  const focusPoint = (p: FocusPoint) => { setFollow(false); setFocus({ ...p, n: Date.now() }); };
  const focusStop = (id: string) => { const s = t.schedule.stops.find((x) => x.dest.id === id); if (s) focusPoint({ lat: s.dest.lat, lon: s.dest.lon, label: s.dest.name }); };

  if (!t.ready) return <div className="grid min-h-screen place-items-center text-sm text-[var(--mute)]">Loading Santa Command Center…</div>;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-[var(--navy-700)] bg-[var(--navy-900)] px-4 py-3">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-semibold tracking-wide">SANTA COMMAND CENTER <span className="text-[var(--gold)]">2026</span></h1>
            <p className="text-[11px] text-[var(--mute)]">Independent tracker · not affiliated with NORAD</p>
          </div>
          {<ClockControls mode={t.clock.mode} speed={t.clock.speed} onLive={t.startLive} onDemo={(s) => t.startDemo(s)} onSpeed={t.setSpeed} />}
        </div>
      </header>
      <div className="flex items-center gap-2 bg-[#3a2a05] px-4 py-1.5 text-xs text-[var(--gold)]" role="status">
        <TriangleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>SIMULATION MODE: positions and times are calculated by this app, not official NORAD data.{t.clock.mode === "demo" && ` Demo replay running at ${t.clock.speed}x.`}</span>
      </div>
      <main className="mx-auto grid w-full max-w-[1400px] flex-1 gap-3 p-3 lg:grid-cols-[1fr_420px]">
        <div className="card relative h-[55vh] min-h-[320px] overflow-hidden lg:h-[calc(100vh-150px)]">
          <SantaMap schedule={t.schedule} state={t.state} follow={follow} focus={focus} onSelectStop={focusStop} />
          <button onClick={() => setFollow((f) => !f)} aria-pressed={follow} className={`absolute left-3 top-3 flex items-center gap-1.5 rounded-md border bg-[var(--navy-900)]/90 px-2.5 py-1.5 text-xs ${follow ? "border-[var(--gold)] text-[var(--gold)]" : "border-[var(--navy-700)]"}`}>
            <Crosshair className="h-3.5 w-3.5" />Follow Santa
          </button>
        </div>
        <aside className="flex min-w-0 flex-col gap-3 lg:max-h-[calc(100vh-150px)] lg:overflow-y-auto">
          <Countdown />
          <nav className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--navy-900)] p-1" aria-label="Panels">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => setTab(id)} aria-current={tab === id} className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs ${tab === id ? "bg-[var(--navy-700)] text-[var(--ink)]" : "text-[var(--mute)]"}`}>
                <Icon className="h-3.5 w-3.5" />{label}
              </button>
            ))}
          </nav>
          {tab === "dashboard" && <Dashboard state={t.state} schedule={t.schedule} />}
          {tab === "destinations" && <Destinations schedule={t.schedule} state={t.state} onFocus={focusPoint} />}
          {tab === "feed" && <ActivityFeed events={t.state.events} nowMs={t.nowMs} />}
        </aside>
      </main>
      <footer className="px-4 pb-4 text-center text-[11px] text-[var(--mute)]">
        Simulated tracking. City data © GeoNames (CC BY 4.0). Country outlines: Natural Earth (public domain). Not affiliated with NORAD.
      </footer>
    </div>
  );
}
