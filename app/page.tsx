"use client";
import { useMemo, useState } from "react";
import { Crosshair, Gauge, ListChecks, MapPin, TriangleAlert } from "lucide-react";
import dynamic from "next/dynamic";
import { useTracking } from "@/hooks/useTracking";
import { useCityRows } from "@/hooks/useCityRows";
import Dashboard from "@/components/dashboard/Dashboard";
import Countdown from "@/components/christmas/Countdown";
import Destinations, { type FocusPoint } from "@/components/tracking/Destinations";
import ActivityFeed from "@/components/tracking/ActivityFeed";
import { useCityData } from "@/hooks/useCityData";
import { deliveredCount } from "@/lib/data/cityTimes";
import { cityWaveEvents } from "@/lib/tracking/cityEvents";
import ClockControls from "@/components/navigation/ClockControls";

const SantaGlobe = dynamic(() => import("@/components/map/SantaGlobe"), { ssr: false, loading: () => <div className="grid h-full place-items-center text-sm text-[var(--mute)]">Loading 3D globe…</div> });
const SantaMap = dynamic(() => import("@/components/map/SantaMap"), { ssr: false, loading: () => <div className="grid h-full place-items-center text-sm text-[var(--mute)]">Loading map…</div> });
type Tab = "dashboard" | "destinations" | "feed";
const TABS: { id: Tab; label: string; icon: typeof Gauge }[] = [
  { id: "dashboard", label: "Dashboard", icon: Gauge },
  { id: "destinations", label: "Find city", icon: MapPin },
  { id: "feed", label: "Activity", icon: ListChecks },
];

export default function Home() {
  const rowsState = useCityRows();
  const t = useTracking(rowsState.status === "ready" ? rowsState.rows : null);
  const cityData = useCityData(t.schedule);
  const cityStats = cityData ? { delivered: deliveredCount(cityData, t.nowMs), total: cityData.rows.length } : null;
  const sec = Math.floor(t.nowMs / 1000);
  const feedEvents = useMemo(() => {
    if (!cityData) return t.state.events;
    return [...t.state.events, ...cityWaveEvents(cityData, sec * 1000, t.schedule.departPoleMs)].sort((a, b) => a.atMs - b.atMs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cityData, sec, t.state.events.length]);
  const [tab, setTab] = useState<Tab>("dashboard");
  const [follow, setFollow] = useState(true);
  const [view, setView] = useState<"3d" | "2d">("3d");
  const [viewNote, setViewNote] = useState<string | null>(null);
  const [modelLoaded, setModelLoaded] = useState(false);
  const [focus, setFocus] = useState<{ lat: number; lon: number; label: string; n: number } | null>(null);
  const focusPoint = (p: FocusPoint) => { setFollow(false); setFocus({ ...p, n: Date.now() }); };
  const focusStop = (id: string) => { const s = t.schedule.stops.find((x) => x.dest.id === id); if (s) focusPoint({ lat: s.dest.lat, lon: s.dest.lon, label: s.dest.name }); };

  if (!t.ready || rowsState.status === "loading") return <div className="grid min-h-screen place-items-center text-sm text-[var(--mute)]">Loading Santa Command Center and 65,950 cities…</div>;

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
          {view === "3d"
            ? <SantaGlobe schedule={t.schedule} state={t.state} follow={follow} focus={focus} cityData={cityData} onUserInteract={() => setFollow(false)} onModelStatus={setModelLoaded} onError={(m) => { setViewNote(m); setView("2d"); }} />
            : <SantaMap schedule={t.schedule} state={t.state} follow={follow} focus={focus} cityData={cityData} onSelectStop={focusStop} />}
          <div className="absolute right-3 top-3 z-10 flex overflow-hidden rounded-md border border-[var(--navy-700)] bg-[var(--navy-900)]/90 text-xs" role="group" aria-label="Map view" style={view === "2d" ? { right: 56 } : undefined}>
            {(["3d", "2d"] as const).map((v) => (<button key={v} onClick={() => { setView(v); setViewNote(null); }} aria-pressed={view === v} className={`px-2.5 py-1.5 ${view === v ? "bg-[var(--navy-700)] text-[var(--gold)]" : ""}`}>{v.toUpperCase()}</button>))}
          </div>
          {viewNote && <div className="absolute bottom-3 left-3 right-3 z-10 rounded bg-[var(--navy-800)] px-3 py-2 text-xs text-[var(--gold)]">{viewNote} Showing the 2D map instead.</div>}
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
          {tab === "dashboard" && <Dashboard state={t.state} schedule={t.schedule} cities={cityStats} />}
          {tab === "destinations" && <Destinations schedule={t.schedule} state={t.state} onFocus={focusPoint} />}
          {tab === "feed" && <ActivityFeed events={feedEvents} nowMs={t.nowMs} />}
        </aside>
      </main>
      <footer className="px-4 pb-4 text-center text-[11px] text-[var(--mute)]">
        Simulated tracking. City data © GeoNames (CC BY 4.0). Country outlines: Natural Earth (public domain). Not affiliated with NORAD.{modelLoaded && " Sleigh model: \"Animated Low-Poly Santa's Sleigh with Reindeers\" by julija.pesticek (Sketchfab)."}
      </footer>
    </div>
  );
}
