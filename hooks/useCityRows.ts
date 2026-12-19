"use client";
import { useEffect, useState } from "react";
import { loadCities } from "@/lib/data/cities";
import type { CityRow } from "@/lib/data/cityTimes";

export type CityRowsState = { status: "loading" } | { status: "failed" } | { status: "ready"; rows: CityRow[] };

export function useCityRows(): CityRowsState {
  const [s, setS] = useState<CityRowsState>({ status: "loading" });
  useEffect(() => { loadCities().then((i) => setS({ status: "ready", rows: i.rows })).catch(() => setS({ status: "failed" })); }, []);
  return s;
}
