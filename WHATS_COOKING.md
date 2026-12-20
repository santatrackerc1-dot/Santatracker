# WHAT'S COOKING (quick status for the next account)

**Stage:** Phase 4 (tracking experience) first version built; Phase 6 QA + Phase 5 modules next.
**Last updated by:** Account 1. Production build passes (`npm run build`). Engine tests 10/10.

## Working (code exists)
- Tracking engine (`lib/geo`, `lib/tracking`, `lib/providers/simulation.ts`): 31-city west-bound route, arrivals at 02:00 local Dec 25, distance-aware gaps (max cruise 12,000 km/h), deterministic events with unique ids.
- UI (`app/page.tsx`): MapLibre map with bundled country outlines (`public/data/countries-110m.json`), sleigh marker, flown/upcoming route (antimeridian-safe), city markers (green visited / red upcoming), Follow Santa toggle, click city to fly to it.
- Dashboard (lat/lon, speed, distance traveled/remaining, visited/remaining, duration, status), Cities tab (search, local time, distance, status, ETA window, follow stars saved in localStorage, San Juan featured), Activity feed, Christmas countdown (visitor local tz, Eve/Day/Over modes), clock controls (Real time / Demo replay at 1x/60x/600x/3600x, saved in localStorage).
- Permanent "SIMULATION MODE" banner. Source is labelled simulated everywhere.

## Verified (headless Chromium via puppeteer-core + @sparticuz/chromium, SwiftShader WebGL)
- Production build renders the map, route, markers, sleigh, dashboard, countdown, city search on desktop (1280x800) and mobile (390x844); no console errors. Test harness lives outside the repo (npm i puppeteer-core @sparticuz/chromium in a scratch dir; pass localStorage `scc.clock.v1` to start Demo mode).
- Real GPU/browser behaviour and Vercel deployment still untested.
- Not deployed to Vercel. No official data provider (none exists publicly).

## Not built yet
Command Center page, Santa/reindeer profile, 3D globe (Cesium evaluation), Puerto Rico dedicated page, weather, trivia, sound, shareable city pages, accessibility audit.

## 3D Earth (CesiumJS, NORAD-style)
- Replaced the three.js globe (user disliked it). `components/map/SantaCesium.tsx` loads the prebuilt CesiumJS bundle from `/public/cesium` (copied from node_modules by `scripts/copy-cesium.cjs` via `predev`/`prebuild`; folder is gitignored, so `cesium` must stay in `dependencies` for Vercel).
- Imagery: bundled Natural Earth II (always works, offline) + NASA GIBS Blue Marble (day) and VIIRS Black Marble (night lights) as optional layers (free, no key). **GIBS layers could not be tested from the sandbox (network allowlist); tile failures are swallowed and fall back to Natural Earth.** Please check the live site shows night-side city lights.
- Real sun: viewer clock is set to the simulated mission time every frame, so the day/night terminator is correct for Dec 25.
- Interactive: drag/zoom/tilt; click any of 65,950 city points for an info card (local time, distance from Santa, delivered/waiting, simulated time); city search flies the camera there; Follow Santa uses Cesium trackedEntity (user can still orbit/zoom while following); 3D/2D toggle keeps the MapLibre 2D map.
- Sleigh: original generated model `public/models/sleigh.glb` (Santa + 8 reindeer + Rudolph), made by `scripts/make-sleigh.py` (trimesh). Heading offset constant `MODEL_HEADING_OFFSET` is tuned for it; a replacement model may need a different value. No Ion token/account is used.
- ?debug in the URL exposes `window.__sccViewer` for browser tests.
- Verified (headless Chromium): renders, sleigh faces direction of travel, city click card, no page errors. Not verified: GIBS tiles, real GPU/mobile performance (66k points + Cesium is heavy; watch phones).

## Every-city tracking
- All 65,950 cities get a simulated delivery time: 02:00 local clock time in their tz (tz-lookup), shifted by longitude from the zone's central meridian (eastern cities first), clamped to the mission window. Code: `lib/data/cityTimes.ts`, `hooks/useCityData.ts`, `lib/tracking/cityEvents.ts`. Computes in ~180 ms. Test: `npx tsx --tsconfig tsconfig.json scripts/test-cities.ts`.
- **Sleigh now flies a city-to-city tour** (`lib/tracking/tour.ts`, `lib/providers/tour.ts`): 957 stops = 31 original hubs + top ~1000 cities by population, ordered by wave time then nearest-neighbour inside windows of 60 cities; cruise cap 50,000 km/h; ~358,000 km; mission ~28.5 h (sleigh lags the wave by avg 27 min, max ~2 h). If cities fail to load, falls back to the old 31-hub provider (`lib/providers/simulation.ts`).
- Cities not in the tour are still marked delivered by the wave (map dots turn green, dashboard counter, feed wave events). It is NOT a 66k-stop flight path.
- Tests: `scripts/test-tour.ts` (957 stops, no teleporting: max 69 km per 5 s, unique ids).
- Known: ~19 legs are >2,500 km (N-S sweeps across continents, a few sea crossings). Ideas: 2-opt improvement, land-aware routing.
- Map filters re-run every 3 s of mission time (`setFilter` on 66k points); watch perf on low-end phones.

## Cities
- Map plots all cities as small dots from zoom 3+ (hover shows name). `public/data/cities.json`: 65,950 cities (pop >= 3000) generated by `node scripts/build-cities.cjs` from devDependency `all-the-cities` (GeoNames, CC BY 4.0). Lazy-loaded (2.6 MB, ~1.1 MB gzipped) when the Find city tab opens. Timezone per city via `tz-lookup` (offline). Non-route cities use the simulated "02:00 local on Dec 25" rule; route cities use their scheduled arrival.

## Known issues
- maplibre-gl is pinned to **4.7.1** on purpose: v6 needs manual worker setup and rendered a blank map ("Worker failed to load").
- MapLibre CSS overrides Tailwind positioning on the map container; container uses inline absolute style. Marker outer element must never get a CSS transform.
- `npm audit`: 2 vulns (1 high, 1 moderate) in deps; run `npm audit` and review (do not blindly `--force`).
- Dates: mission is Dec 25 02:00 local per city; real-time mode shows "preflight" until the mission starts (~Dec 24 ~10:00 UTC), so use Demo replay to preview before then.

## Next steps
1. Run in browser, fix visual/mobile bugs. 2. Deploy to Vercel (import GitHub repo). 3. Command Center + profile pages. 4. Larger city dataset for search. 5. Puerto Rico page.
