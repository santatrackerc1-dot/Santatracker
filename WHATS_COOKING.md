# WHAT'S COOKING (quick status for the next account)

**Stage:** Phase 4 (tracking experience) first version built; Phase 6 QA + Phase 5 modules next.
**Last updated by:** Account 1. Production build passes (`npm run build`). Engine tests 10/10.

## Working (code exists)
- Tracking engine (`lib/geo`, `lib/tracking`, `lib/providers/simulation.ts`): 31-city west-bound route, arrivals at 02:00 local Dec 25, distance-aware gaps (max cruise 12,000 km/h), deterministic events with unique ids.
- UI (`app/page.tsx`): MapLibre map with bundled country outlines (`public/data/countries-110m.json`), sleigh marker, flown/upcoming route (antimeridian-safe), city markers (green visited / red upcoming), Follow Santa toggle, click city to fly to it.
- Dashboard (lat/lon, speed, distance traveled/remaining, visited/remaining, duration, status), Cities tab (search, local time, distance, status, ETA window, follow stars saved in localStorage, San Juan featured), Activity feed, Christmas countdown (visitor local tz, Eve/Day/Over modes), clock controls (Real time / Demo replay at 1x/60x/600x/3600x, saved in localStorage).
- Permanent "SIMULATION MODE" banner. Source is labelled simulated everywhere.

## NOT verified
- **Nothing has been tested in a real browser** (no browser in sandbox). Map rendering, marker animation, mobile layout and console errors are UNVERIFIED. First task for next session: open `npm run dev`/Vercel preview and check.
- Not deployed to Vercel. No official data provider (none exists publicly).

## Not built yet
Command Center page, Santa/reindeer profile, 3D globe (Cesium evaluation), worldwide city search (only the 31 route cities are searchable), Puerto Rico dedicated page, weather, trivia, sound, shareable city pages, accessibility audit.

## Known issues
- `npm audit`: 2 vulns (1 high, 1 moderate) in deps; run `npm audit` and review (do not blindly `--force`).
- Dates: mission is Dec 25 02:00 local per city; real-time mode shows "preflight" until the mission starts (~Dec 24 ~10:00 UTC), so use Demo replay to preview before then.

## Next steps
1. Run in browser, fix visual/mobile bugs. 2. Deploy to Vercel (import GitHub repo). 3. Command Center + profile pages. 4. Larger city dataset for search. 5. Puerto Rico page.
