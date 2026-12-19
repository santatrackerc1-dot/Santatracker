/** Shared country-geometry helpers. */
/** Natural Earth polygons that cross the date line (e.g. Russia, Fiji) come with lon jumping +-180; make rings continuous. Antarctica is dropped (not drawable in Mercator). */
export function unwrapRing(ring: number[][]): number[][] {
  let off = 0; let prev = ring[0][0];
  return ring.map(([lon, lat]) => { if (lon - prev > 180) off -= 360; else if (lon - prev < -180) off += 360; prev = lon; return [lon + off, lat]; });
}
export function unwrapCountries(fc: GeoJSON.FeatureCollection): GeoJSON.FeatureCollection {
  const features = fc.features.filter((f) => (f.properties as { name?: string } | null)?.name !== "Antarctica").map((f) => {
    const g = f.geometry;
    if (g.type === "Polygon") return { ...f, geometry: { ...g, coordinates: g.coordinates.map(unwrapRing) } };
    if (g.type === "MultiPolygon") return { ...f, geometry: { ...g, coordinates: g.coordinates.map((p) => p.map(unwrapRing)) } };
    return f;
  });
  return { ...fc, features } as GeoJSON.FeatureCollection;
}

