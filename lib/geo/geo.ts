/** Pure geographic utilities. No UI or framework imports. */
export const EARTH_RADIUS_KM = 6371.0088;
export type LatLon = { lat: number; lon: number };

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

export function normalizeLon(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

/** Great-circle distance in km. */
export function haversineKm(a: LatLon, b: LatLon): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial bearing a -> b in degrees [0, 360). */
export function bearingDeg(a: LatLon, b: LatLon): number {
  const y = Math.sin(rad(b.lon - a.lon)) * Math.cos(rad(b.lat));
  const x =
    Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) -
    Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon - a.lon));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

/** Point at fraction f (0..1) along the great circle a -> b. Longitude normalized to [-180, 180]. */
export function interpolateGreatCircle(a: LatLon, b: LatLon, f: number): LatLon {
  if (f <= 0) return { lat: a.lat, lon: normalizeLon(a.lon) };
  if (f >= 1) return { lat: b.lat, lon: normalizeLon(b.lon) };
  const d = haversineKm(a, b) / EARTH_RADIUS_KM;
  if (d < 1e-9) return { lat: a.lat, lon: normalizeLon(a.lon) };
  const A = Math.sin((1 - f) * d) / Math.sin(d);
  const B = Math.sin(f * d) / Math.sin(d);
  const x = A * Math.cos(rad(a.lat)) * Math.cos(rad(a.lon)) + B * Math.cos(rad(b.lat)) * Math.cos(rad(b.lon));
  const y = A * Math.cos(rad(a.lat)) * Math.sin(rad(a.lon)) + B * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon));
  const z = A * Math.sin(rad(a.lat)) + B * Math.sin(rad(b.lat));
  return { lat: deg(Math.atan2(z, Math.sqrt(x * x + y * y))), lon: normalizeLon(deg(Math.atan2(y, x))) };
}

/** Sample a great-circle path into [lon, lat] points (for drawing). */
export function samplePath(a: LatLon, b: LatLon, steps: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const p = interpolateGreatCircle(a, b, i / steps);
    out.push([p.lon, p.lat]);
  }
  return out;
}

/** Split a polyline at the antimeridian so MapLibre does not draw a line across the whole map. */
export function splitAtAntimeridian(points: [number, number][]): [number, number][][] {
  if (points.length === 0) return [];
  const lines: [number, number][][] = [];
  let cur: [number, number][] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [lon0, lat0] = points[i - 1];
    const [lon1, lat1] = points[i];
    if (Math.abs(lon1 - lon0) > 180) {
      const east = lon0 > 0; // crossing from +lon side to -lon side
      const edge0 = east ? 180 : -180;
      const edge1 = east ? -180 : 180;
      const adj1 = east ? lon1 + 360 : lon1 - 360;
      const t = (edge0 - lon0) / (adj1 - lon0);
      const latX = lat0 + (lat1 - lat0) * t;
      cur.push([edge0, latX]);
      lines.push(cur);
      cur = [[edge1, latX]];
    }
    cur.push(points[i]);
  }
  lines.push(cur);
  return lines;
}
