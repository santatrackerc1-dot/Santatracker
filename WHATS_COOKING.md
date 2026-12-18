# WHAT'S COOKING (quick status for the next account)

**Stage:** Phase 3 (tracking engine) done; Phase 4 (map + UI) next.
**Last updated by:** Account 1.

## Completed (code exists + tested)
- Next.js 15 / React 19 / TypeScript / Tailwind scaffold; deps: maplibre-gl, framer-motion, lucide-react.
- `lib/geo/geo.ts`: haversine, bearing, great-circle interpolation, antimeridian line splitting.
- `lib/geo/time.ts`: IANA timezone offset helpers (UTC internally), duration formatting.
- `lib/data/destinations.ts`: 31 ordered west-bound destinations (San Juan, Puerto Rico featured).
- `lib/tracking/*`: deterministic schedule (02:00 local on Dec 25 per city), engine, event generation.
- `lib/providers/simulation.ts`: simulation provider, always labelled "simulated".
- `scripts/test-engine.ts`: 10 passing tests (`npx tsx --tsconfig tsconfig.json scripts/test-engine.ts`).

## Not done yet
- No map/UI yet (still default Next.js page). No countdown, search, dashboard, command center, profile, feed.
- Production build (`npm run build`) not yet run on our code. Not deployed to Vercel.
- `npm audit` reports 2 vulnerabilities (1 high, 1 moderate); not yet investigated.

## Key discoveries
- NORAD has **no documented public API/feed**. Cesium powers NORAD's 3D app but is not a data source. So: independent simulation, labelled as such. Provider interface allows an official provider later.
- noradsanta.org does not resolve from the dev sandbox (network allowlist); not inspected directly.

## Decisions
- Map: bundled Natural Earth country data (world-atlas) rendered by MapLibre, so the map works with zero external tile services. Optional vector tiles can be added later.

## Next steps
1. Install world-atlas + topojson-client; build `components/map/SantaMap.tsx` (countries, route, markers, sleigh).
2. Hook `useTracking` (provider + clock + demo speed). 3. Dashboard, countdown, destination search. 4. `npm run build`, fix audit.
