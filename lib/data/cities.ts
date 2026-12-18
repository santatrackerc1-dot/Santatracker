import tzlookup from "tz-lookup";

/** [name, countryCode, lat, lon, population] */
type Row = [string, string, number, number, number];
export interface City { key: string; name: string; cc: string; country: string; lat: number; lon: number; pop: number; tz: string; featured?: boolean; routeStopId?: string }

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
let regionNames: Intl.DisplayNames | null = null;
export function countryName(cc: string): string {
  try { regionNames ??= new Intl.DisplayNames(["en"], { type: "region" }); return regionNames.of(cc) ?? cc; } catch { return cc; }
}
export function tzFor(lat: number, lon: number): string {
  try { return tzlookup(lat, lon); } catch { return "UTC"; }
}
export function makeCity(r: Row): City {
  const [name, cc, lat, lon, pop] = r;
  return { key: `${name}|${cc}|${lat}|${lon}`, name, cc, country: countryName(cc), lat, lon, pop, tz: tzFor(lat, lon) };
}

interface Index { rows: Row[]; names: string[] }
let cache: Promise<Index> | null = null;

/** Lazy-load the ~65k city list (public/data/cities.json). Rejects on network failure; callers show an error. */
export function loadCities(): Promise<Index> {
  cache ??= fetch("/data/cities.json").then(async (res) => {
    if (!res.ok) throw new Error(`cities.json ${res.status}`);
    const rows = (await res.json()) as Row[];
    if (!Array.isArray(rows)) throw new Error("bad cities.json");
    return { rows, names: rows.map((r) => norm(r[0])) };
  }).catch((e) => { cache = null; throw e; });
  return cache;
}

/** Rows are pre-sorted by population, so the first matches are the biggest cities. */
export function searchCities(idx: Index, query: string, limit = 25): City[] {
  const q = norm(query.trim());
  if (q.length < 2) return [];
  const starts: number[] = [], contains: number[] = [];
  for (let i = 0; i < idx.names.length && starts.length < limit; i++) {
    const n = idx.names[i];
    if (n.startsWith(q)) starts.push(i);
    else if (contains.length < limit && n.includes(q)) contains.push(i);
  }
  // also match by country name prefix, e.g. "puerto rico"
  const hits = [...starts, ...contains].slice(0, limit);
  if (hits.length < limit) {
    for (let i = 0; i < idx.rows.length && hits.length < limit; i++) {
      if (!hits.includes(i) && norm(countryName(idx.rows[i][1])).startsWith(q)) hits.push(i);
    }
  }
  return hits.map((i) => makeCity(idx.rows[i]));
}

export const FEATURED_QUERIES = ["San Juan|PR"];
