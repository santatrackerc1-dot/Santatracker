# Decisions
1. Independent simulation provider (no official NORAD API exists publicly). Always labelled simulated.
2. Route follows local 02:00 Dec 25 per city; arrival gaps scale with distance (max cruise 12,000 km/h) to avoid teleport-like hops.
3. UTC epoch ms internally; Intl API for timezones (no extra dependency).
4. Bundled country geometry for the base map (reliability, $0).
5. MapLibre with an empty inline style + bundled GeoJSON countries (no tile server, no glyphs, so no text layers; names shown in popups).
6. Tailwind v3 (from create-next-app 15.1.6) kept; Next upgraded to 15.5.x.
7. maplibre-gl pinned 4.7.1 (v6 blank map due to worker loading).
8. 65,950-city dataset (GeoNames via all-the-cities, pop>=3000), lazy-loaded; tz via tz-lookup. Non-route cities use a labelled 02:00-local simulation rule.
9. Antarctica dropped from base map; date-line polygons unwrapped client-side.
10. Every-city tracking = longitude-aware delivery wave over all cities; sleigh flies hub backbone. Avoids a physically absurd 66k-stop flight path.
11. City-to-city tour (user request: look faster, not steady over oceans). 957 stops, 50,000 km/h cap, NN window 60 (tuned by lab runs: 20/60/120/250/500). Hub provider kept as fallback.
12. 3D globe built with three.js (MapLibre 4.x has no globe projection; Cesium too heavy for a $0 Vercel Hobby app). 2D MapLibre map kept as a toggle/fallback.
13. Sketchfab models cannot be embedded on a WebGL globe via iframe; user supplies a downloaded GLB at public/models/sleigh.glb.
