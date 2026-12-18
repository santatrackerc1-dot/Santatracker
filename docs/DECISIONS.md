# Decisions
1. Independent simulation provider (no official NORAD API exists publicly). Always labelled simulated.
2. Route follows local 02:00 Dec 25 per city; arrival gaps scale with distance (max cruise 12,000 km/h) to avoid teleport-like hops.
3. UTC epoch ms internally; Intl API for timezones (no extra dependency).
4. Bundled country geometry for the base map (reliability, $0).
5. MapLibre with an empty inline style + bundled GeoJSON countries (no tile server, no glyphs, so no text layers; names shown in popups).
6. Tailwind v3 (from create-next-app 15.1.6) kept; Next upgraded to 15.5.x.
