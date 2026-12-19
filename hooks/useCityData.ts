"use client";
import { useEffect, useState } from "react";
import { loadCities } from "@/lib/data/cities";
import { computeCityData, type CityData } from "@/lib/data/cityTimes";
import type { Schedule } from "@/lib/tracking/types";

/** Loads ~66k cities and computes each one's simulated delivery time. Null until ready (or if loading fails). */
export function useCityData(schedule: Schedule): CityData | null {
  const [data, setData] = useState<CityData | null>(null);
  useEffect(() => {
    let alive = true;
    loadCities().then((idx) => { if (alive) setData(computeCityData(idx.rows, schedule.year, schedule.departPoleMs, schedule.returnArriveMs)); }).catch(() => { /* optional layer */ });
    return () => { alive = false; };
  }, [schedule]);
  return data;
}
