import type { LatLon } from "@/lib/geo/geo";

export interface Destination extends LatLon {
  hub?: boolean; // one of the original timezone hub cities
  id: string;
  name: string;
  country: string;
  tz: string; // IANA timezone
  featured?: boolean;
}

export const NORTH_POLE: LatLon & { name: string } = { name: "North Pole", lat: 90, lon: 0 };

/**
 * Ordered west-bound route: starts at the International Date Line (UTC+14) and
 * follows local time zones. Order must keep UTC offsets non-increasing.
 * Coordinates are approximate city centres.
 */
export const DESTINATIONS: Destination[] = ([
  { id: "kiritimati", name: "Kiritimati", country: "Kiribati", lat: 1.87, lon: -157.4, tz: "Pacific/Kiritimati" },
  { id: "auckland", name: "Auckland", country: "New Zealand", lat: -36.85, lon: 174.76, tz: "Pacific/Auckland" },
  { id: "suva", name: "Suva", country: "Fiji", lat: -18.14, lon: 178.44, tz: "Pacific/Fiji" },
  { id: "sydney", name: "Sydney", country: "Australia", lat: -33.87, lon: 151.21, tz: "Australia/Sydney" },
  { id: "brisbane", name: "Brisbane", country: "Australia", lat: -27.47, lon: 153.03, tz: "Australia/Brisbane" },
  { id: "tokyo", name: "Tokyo", country: "Japan", lat: 35.68, lon: 139.69, tz: "Asia/Tokyo" },
  { id: "seoul", name: "Seoul", country: "South Korea", lat: 37.57, lon: 126.98, tz: "Asia/Seoul" },
  { id: "manila", name: "Manila", country: "Philippines", lat: 14.6, lon: 120.98, tz: "Asia/Manila" },
  { id: "beijing", name: "Beijing", country: "China", lat: 39.9, lon: 116.41, tz: "Asia/Shanghai" },
  { id: "bangkok", name: "Bangkok", country: "Thailand", lat: 13.76, lon: 100.5, tz: "Asia/Bangkok" },
  { id: "dhaka", name: "Dhaka", country: "Bangladesh", lat: 23.81, lon: 90.41, tz: "Asia/Dhaka" },
  { id: "delhi", name: "Delhi", country: "India", lat: 28.61, lon: 77.21, tz: "Asia/Kolkata" },
  { id: "dubai", name: "Dubai", country: "United Arab Emirates", lat: 25.2, lon: 55.27, tz: "Asia/Dubai" },
  { id: "moscow", name: "Moscow", country: "Russia", lat: 55.76, lon: 37.62, tz: "Europe/Moscow" },
  { id: "nairobi", name: "Nairobi", country: "Kenya", lat: -1.29, lon: 36.82, tz: "Africa/Nairobi" },
  { id: "cairo", name: "Cairo", country: "Egypt", lat: 30.04, lon: 31.24, tz: "Africa/Cairo" },
  { id: "athens", name: "Athens", country: "Greece", lat: 37.98, lon: 23.73, tz: "Europe/Athens" },
  { id: "paris", name: "Paris", country: "France", lat: 48.86, lon: 2.35, tz: "Europe/Paris" },
  { id: "lagos", name: "Lagos", country: "Nigeria", lat: 6.52, lon: 3.38, tz: "Africa/Lagos" },
  { id: "london", name: "London", country: "United Kingdom", lat: 51.51, lon: -0.13, tz: "Europe/London" },
  { id: "reykjavik", name: "Reykjavik", country: "Iceland", lat: 64.15, lon: -21.94, tz: "Atlantic/Reykjavik" },
  { id: "sao-paulo", name: "São Paulo", country: "Brazil", lat: -23.55, lon: -46.63, tz: "America/Sao_Paulo" },
  { id: "buenos-aires", name: "Buenos Aires", country: "Argentina", lat: -34.6, lon: -58.38, tz: "America/Argentina/Buenos_Aires" },
  { id: "san-juan", name: "San Juan", country: "Puerto Rico", lat: 18.47, lon: -66.11, tz: "America/Puerto_Rico", featured: true },
  { id: "new-york", name: "New York", country: "United States", lat: 40.71, lon: -74.01, tz: "America/New_York" },
  { id: "chicago", name: "Chicago", country: "United States", lat: 41.88, lon: -87.63, tz: "America/Chicago" },
  { id: "mexico-city", name: "Mexico City", country: "Mexico", lat: 19.43, lon: -99.13, tz: "America/Mexico_City" },
  { id: "denver", name: "Denver", country: "United States", lat: 39.74, lon: -104.99, tz: "America/Denver" },
  { id: "los-angeles", name: "Los Angeles", country: "United States", lat: 34.05, lon: -118.24, tz: "America/Los_Angeles" },
  { id: "anchorage", name: "Anchorage", country: "United States", lat: 61.22, lon: -149.9, tz: "America/Anchorage" },
  { id: "honolulu", name: "Honolulu", country: "United States", lat: 21.31, lon: -157.86, tz: "Pacific/Honolulu" },
] as Destination[]).map((d) => ({ ...d, hub: true }));
