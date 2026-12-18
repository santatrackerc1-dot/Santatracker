# Santa Command Center 2026
Santa-tracking web app (Next.js, TypeScript, Tailwind, MapLibre). Tracking data is an independent **simulation**, not official NORAD data.

## Develop
`npm install && npm run dev` · Tests: `npx tsx --tsconfig tsconfig.json scripts/test-engine.ts`

Status and next steps: see WHATS_COOKING.md.

## Data credits
Cities: GeoNames (CC BY 4.0) via `all-the-cities`. Countries: Natural Earth via `world-atlas`. Regenerate cities: `node scripts/build-cities.cjs`.
