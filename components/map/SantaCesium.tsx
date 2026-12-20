"use client";
import { useEffect, useRef, useState } from "react";
import type * as CesiumNS from "cesium";
import type { Schedule, TrackingState } from "@/lib/tracking/types";
import type { CityData } from "@/lib/data/cityTimes";
import { NORTH_POLE } from "@/lib/data/destinations";
import { deliveredCount } from "@/lib/data/cityTimes";
import type { MapFocus } from "./SantaMap";

type C = typeof CesiumNS;
declare global { interface Window { Cesium?: C; CESIUM_BASE_URL?: string } }

export const SLEIGH_MODEL_URL = "/models/sleigh.glb";
/** Radians added to the heading if a replacement model's nose does not point along +X. */
const MODEL_HEADING_OFFSET = Math.PI / 2; // our generated model: nose +X in glTF = 90 deg off Cesium's forward axis
const SLEIGH_ALTITUDE_M = 120_000;

let cesiumPromise: Promise<C> | null = null;
/** Loads the prebuilt CesiumJS bundle copied to /public/cesium (see scripts/copy-cesium.cjs). */
function loadCesium(): Promise<C> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.Cesium) return Promise.resolve(window.Cesium);
  cesiumPromise ??= new Promise<C>((resolve, reject) => {
    window.CESIUM_BASE_URL = "/cesium/";
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "/cesium/Widgets/widgets.css"; document.head.appendChild(css);
    const s = document.createElement("script"); s.src = "/cesium/Cesium.js"; s.async = true;
    s.onload = () => (window.Cesium ? resolve(window.Cesium) : reject(new Error("Cesium missing")));
    s.onerror = () => { cesiumPromise = null; reject(new Error("Cesium failed to load")); };
    document.head.appendChild(s);
  });
  return cesiumPromise;
}

interface Props {
  schedule: Schedule; state: TrackingState; follow: boolean; focus?: MapFocus | null; cityData?: CityData | null;
  onSelectCity?: (index: number) => void; onFollowChange?: (follow: boolean) => void; onError?: (msg: string) => void;
}

export default function SantaCesium({ schedule, state, follow, focus, cityData, onSelectCity, onFollowChange, onError }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready">("loading");
  const stateRef = useRef(state); stateRef.current = state;
  const followRef = useRef(follow); followRef.current = follow;
  const cityRef = useRef(cityData); cityRef.current = cityData;
  const cb = useRef({ onSelectCity, onFollowChange, onError }); cb.current = { onSelectCity, onFollowChange, onError };
  const api = useRef<{ setFollow: (f: boolean) => void; fly: (f: MapFocus) => void; syncCities: () => void } | null>(null);

  useEffect(() => {
    const el = host.current; if (!el) return;
    let destroyed = false; let viewer: CesiumNS.Viewer | null = null; let unsub: (() => void) | null = null;

    (async () => {
      let Cesium: C;
      try { Cesium = await loadCesium(); } catch { cb.current.onError?.("Could not load the 3D engine."); return; }
      if (destroyed) return;
      try {
        Cesium.Ion.defaultAccessToken = ""; // we never use Cesium ion (no account, $0)
        viewer = new Cesium.Viewer(el, {
          baseLayer: false, baseLayerPicker: false, geocoder: false, homeButton: false, sceneModePicker: false, navigationHelpButton: false,
          animation: false, timeline: false, fullscreenButton: false, infoBox: false, selectionIndicator: false, shouldAnimate: false,
          skyAtmosphere: new Cesium.SkyAtmosphere(), msaaSamples: 1,
        });
      } catch { cb.current.onError?.("3D view needs WebGL, which isn't available here."); return; }
      const v = viewer; const scene = v.scene;
      v.resolutionScale = Math.min(window.devicePixelRatio || 1, 1.5);
      scene.globe.enableLighting = true; scene.globe.dynamicAtmosphereLighting = true; scene.globe.showGroundAtmosphere = true;
      scene.globe.baseColor = Cesium.Color.fromCssColorString("#06122a"); scene.fog.enabled = true; scene.highDynamicRange = false;
      scene.screenSpaceCameraController.minimumZoomDistance = 80_000; scene.screenSpaceCameraController.maximumZoomDistance = 4.5e7;
      v.screenSpaceEventHandler.removeInputAction(Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);
      v.camera.setView({ destination: Cesium.Cartesian3.fromDegrees(20, 25, 2.6e7) });

      // Imagery: bundled Natural Earth II (always works) + optional NASA GIBS Blue Marble (day) and Black Marble (night lights).
      try {
        const ne2 = await Cesium.TileMapServiceImageryProvider.fromUrl(Cesium.buildModuleUrl("Assets/Textures/NaturalEarthII"));
        const base = v.imageryLayers.addImageryProvider(ne2); base.nightAlpha = 0.4;
      } catch { /* globe stays dark but tracking still works */ }
      const gibs = (layer: string, ext: string, credit: string) => {
        const p = new Cesium.UrlTemplateImageryProvider({ url: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${layer}/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.${ext}`, tilingScheme: new Cesium.WebMercatorTilingScheme(), maximumLevel: 8, credit: new Cesium.Credit(credit) });
        p.errorEvent.addEventListener((e: CesiumNS.TileProviderError) => { e.retry = false; }); // a failed tile never breaks the app
        return v.imageryLayers.addImageryProvider(p);
      };
      const day = gibs("BlueMarble_ShadedRelief_Bathymetry", "jpeg", "NASA GIBS / Blue Marble"); day.nightAlpha = 0.0;
      const night = gibs("VIIRS_Black_Marble", "png", "NASA GIBS / Black Marble"); night.dayAlpha = 0.0; night.nightAlpha = 1.0; night.brightness = 1.6;
      if (destroyed) return;

      // Route: faint full path + gold flown path (throttled rebuild)
      const stopsDeg = (n: number) => [NORTH_POLE.lon, NORTH_POLE.lat, ...schedule.stops.slice(0, n).flatMap((s) => [s.dest.lon, s.dest.lat])];
      v.entities.add({ polyline: { positions: Cesium.Cartesian3.fromDegreesArray([...stopsDeg(schedule.stops.length), NORTH_POLE.lon, NORTH_POLE.lat]), width: 1.2, arcType: Cesium.ArcType.GEODESIC, material: new Cesium.PolylineDashMaterialProperty({ color: Cesium.Color.fromCssColorString("#8fa0c4").withAlpha(0.35), dashLength: 14 }) } });
      const doneEntity = v.entities.add({ polyline: { positions: new Cesium.CallbackProperty(() => donePositions, false) as never, width: 3, arcType: Cesium.ArcType.GEODESIC, material: new Cesium.PolylineGlowMaterialProperty({ glowPower: 0.18, color: Cesium.Color.fromCssColorString("#d4af37") }) } });
      void doneEntity;
      let donePositions: CesiumNS.Cartesian3[] = Cesium.Cartesian3.fromDegreesArray(stopsDeg(0).concat(stopsDeg(0)));
      let lastRoute = -1, lastRouteAt = 0;

      // Featured destination (Puerto Rico)
      for (const s of schedule.stops.filter((x) => x.dest.featured)) {
        v.entities.add({ position: Cesium.Cartesian3.fromDegrees(s.dest.lon, s.dest.lat, 0), point: { pixelSize: 9, color: Cesium.Color.fromCssColorString("#c8102e"), outlineColor: Cesium.Color.WHITE, outlineWidth: 2 },
          label: { text: `${s.dest.name}, ${s.dest.country}`, font: "600 13px system-ui", fillColor: Cesium.Color.WHITE, outlineColor: Cesium.Color.BLACK, outlineWidth: 3, style: Cesium.LabelStyle.FILL_AND_OUTLINE, pixelOffset: new Cesium.Cartesian2(0, -18), distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 9e6) } });
      }

      // Cities: one point primitive per city, recolored incrementally as the delivery wave advances
      const CGRAY = Cesium.Color.fromCssColorString("#9fb0d4"), CGREEN = Cesium.Color.fromCssColorString("#34c27a");
      let cityPts: CesiumNS.PointPrimitiveCollection | null = null; let cityFor: CityData | null = null; let paintedCount = 0;
      const syncCities = () => {
        const d = cityRef.current; if (!d) return;
        if (cityFor !== d) {
          if (cityPts) scene.primitives.remove(cityPts);
          cityPts = scene.primitives.add(new Cesium.PointPrimitiveCollection());
          const scaleBy = new Cesium.NearFarScalar(1.5e6, 1.5, 2.2e7, 0.55), alphaBy = new Cesium.NearFarScalar(1e6, 1.0, 3e7, 0.45);
          for (let i = 0; i < d.rows.length; i++) cityPts!.add({ position: Cesium.Cartesian3.fromDegrees(d.rows[i][3], d.rows[i][2], 1500), pixelSize: 2.6, color: CGRAY, id: i, scaleByDistance: scaleBy, translucencyByDistance: alphaBy });
          cityFor = d; paintedCount = 0;
        }
        const n = deliveredCount(d, stateRef.current.nowMs);
        if (n < paintedCount) { for (let k = n; k < paintedCount; k++) cityPts!.get(d.order[k]).color = CGRAY; }
        else for (let k = paintedCount; k < n; k++) cityPts!.get(d.order[k]).color = CGREEN;
        paintedCount = n;
      };

      // Sleigh
      const cur = { pos: Cesium.Cartesian3.fromDegrees(0, 89, SLEIGH_ALTITUDE_M), init: false, heading: 0 };
      const sleigh = v.entities.add({
        position: new Cesium.CallbackPositionProperty(() => cur.pos, false),
        orientation: new Cesium.CallbackProperty(() => Cesium.Transforms.headingPitchRollQuaternion(cur.pos, new Cesium.HeadingPitchRoll(cur.heading, 0, 0)), false) as never,
        model: { uri: SLEIGH_MODEL_URL, minimumPixelSize: 110, maximumScale: 20_000, runAnimations: true },
        viewFrom: new Cesium.Cartesian3(0, -1_100_000, 650_000),
      });

      // Focus marker
      const focusEnt = v.entities.add({ show: false, position: Cesium.Cartesian3.fromDegrees(0, 0), point: { pixelSize: 16, color: Cesium.Color.TRANSPARENT, outlineColor: Cesium.Color.fromCssColorString("#d4af37"), outlineWidth: 3 } });

      // Picking
      const handler = new Cesium.ScreenSpaceEventHandler(scene.canvas);
      handler.setInputAction((m: { position: CesiumNS.Cartesian2 }) => {
        const p = scene.pick(m.position);
        if (p && p.primitive && typeof p.id === "number") cb.current.onSelectCity?.(p.id as number);
      }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
      handler.setInputAction((m: { endPosition: CesiumNS.Cartesian2 }) => {
        const p = scene.pick(m.endPosition); scene.canvas.style.cursor = p && typeof p.id === "number" ? "pointer" : "";
      }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

      const track = (f: boolean) => { v.trackedEntity = f ? sleigh : undefined; };
      v.trackedEntityChanged.addEventListener(() => { if (!v.trackedEntity && followRef.current) cb.current.onFollowChange?.(false); });

      let last = performance.now(); let frames = 0;
      const onTick = () => {
        const now = performance.now(); const dt = Math.min(0.1, (now - last) / 1000); last = now;
        const st = stateRef.current;
        v.clock.currentTime = Cesium.JulianDate.fromDate(new Date(st.nowMs)); // real sun position for the simulated moment
        const target = Cesium.Cartesian3.fromDegrees(st.position.lon, st.position.lat, SLEIGH_ALTITUDE_M);
        if (!cur.init) { cur.pos = target; cur.init = true; } else Cesium.Cartesian3.lerp(cur.pos, target, 1 - Math.exp(-dt * 8), cur.pos);
        const hd = Cesium.Math.toRadians(st.bearing) - Cesium.Math.PI_OVER_TWO + MODEL_HEADING_OFFSET;
        cur.heading = hd;
        if (st.visited !== lastRoute && now - lastRouteAt > 1500) {
          lastRoute = st.visited; lastRouteAt = now;
          const arr = stopsDeg(st.visited); donePositions = Cesium.Cartesian3.fromDegreesArray(arr.length >= 4 ? arr : arr.concat(arr));
        }
        if ((frames++ & 15) === 0) syncCities();
      };
      scene.preUpdate.addEventListener(onTick);

      api.current = {
        setFollow: track,
        fly: (f) => {
          track(false);
          focusEnt.position = new Cesium.ConstantPositionProperty(Cesium.Cartesian3.fromDegrees(f.lon, f.lat, 0)) as never; focusEnt.show = true;
          v.camera.flyToBoundingSphere(new Cesium.BoundingSphere(Cesium.Cartesian3.fromDegrees(f.lon, f.lat, 0), 60_000), { offset: new Cesium.HeadingPitchRange(0, -0.95, 420_000), duration: 2 });
        },
        syncCities,
      };
      if (new URLSearchParams(window.location.search).has("debug")) (window as unknown as { __sccViewer?: CesiumNS.Viewer }).__sccViewer = v; // test hook, only with ?debug
      syncCities(); track(followRef.current); setStatus("ready");
      unsub = () => { scene.preUpdate.removeEventListener(onTick); handler.destroy(); };
    })();

    return () => { destroyed = true; api.current = null; unsub?.(); if (viewer && !viewer.isDestroyed()) viewer.destroy(); viewer = null; };
  }, [schedule]);

  useEffect(() => { api.current?.setFollow(follow); }, [follow, status]);
  useEffect(() => { if (focus) api.current?.fly(focus); }, [focus, status]);
  useEffect(() => { api.current?.syncCities(); }, [cityData, status]);

  return (
    <div className="absolute inset-0">
      <div ref={host} className="absolute inset-0" aria-label="Interactive 3D Earth" />
      {status === "loading" && <div className="absolute inset-0 grid place-items-center bg-[var(--navy-950)] text-sm text-[var(--mute)]">Loading 3D Earth…</div>}
    </div>
  );
}
