import { getSettingsSync } from "./settings";

export type LatLng = { lat: number; lng: number };

export const CLAIM_RANGE_KM = 15;
export const CITY_RADIUS_KM = 40;

const CITIES = [
  { id: "addis-ababa", names: ["addis ababa", "finfinne", "finfine", "አዲስ አበባ"], lat: 9.03, lng: 38.74 },
  { id: "adama", names: ["adama", "nazret", "nazareth", "አዳማ"], lat: 8.54, lng: 39.27 },
  { id: "hawassa", names: ["hawassa", "awassa", "ሐዋሳ"], lat: 7.062, lng: 38.476 },
  { id: "bahir-dar", names: ["bahir dar", "bahirdar", "ባህር ዳር"], lat: 11.594, lng: 37.391 },
  { id: "dire-dawa", names: ["dire dawa", "ድሬዳዋ"], lat: 9.593, lng: 41.866 },
  { id: "mekelle", names: ["mekelle", "mekele", "መቀሌ"], lat: 13.496, lng: 39.475 },
  { id: "gondar", names: ["gondar", "gonder", "ጎንደር"], lat: 12.603, lng: 37.452 },
  { id: "jimma", names: ["jimma", "ጅማ"], lat: 7.667, lng: 36.834 },
  { id: "ginnir", names: ["ginnir", "ginir", "giinir", "ጊኒር"], lat: 7.14, lng: 40.711 },
] as const;

type Place = { lat?: number | null; lng?: number | null; address?: string | null };

export function hasCoords<T extends { lat?: number | null; lng?: number | null } | null | undefined>(
  point?: T,
): point is T & LatLng {
  return Boolean(point && Number(point.lat) && Number(point.lng));
}

export function haversineKm(from: LatLng, to: LatLng) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(from.lat)) * Math.cos(toRad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function estimateMinutes(km: number) {
  return Math.max(1, Math.round((km / 22) * 60));
}

export function formatKm(km: number) {
  if (km < 1) return `${Math.max(50, Math.round(km * 1000))} m`;
  return `${km.toFixed(km < 10 ? 1 : 0)} km`;
}

export function areaLabel(address?: string | null) {
  if (!address?.trim()) return "";
  const parts = address.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]}, ${parts[parts.length - 1]}`;
  return address.trim();
}

export function cityDisplayName(place?: Place | null) {
  const id = resolveCity(place);
  if (!id) return "";
  const city = CITIES.find((row) => row.id === id);
  const english = city?.names.find((name) => /^[a-z ]+$/.test(name));
  if (!english) return "";
  return english.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export type NominatimAddress = {
  neighbourhood?: string;
  suburb?: string;
  quarter?: string;
  village?: string;
  town?: string;
  city?: string;
  municipality?: string;
  county?: string;
  state?: string;
  road?: string;
};

export function nominatimLabel(address?: NominatimAddress | null) {
  if (!address) return "";
  const area = address.neighbourhood || address.suburb || address.quarter || address.road || address.village;
  const city = address.city || address.town || address.municipality || address.state;
  return [area, city].filter(Boolean).filter((part, index, all) => all.indexOf(part) === index).join(", ");
}

export async function fetchPlaceLabel(point: LatLng): Promise<string> {
  const response = await fetch(`/api/geo/place?lat=${point.lat}&lng=${point.lng}`);
  if (!response.ok) return cityDisplayName(point);
  const payload = (await response.json()) as { address?: string };
  return payload.address?.trim() || cityDisplayName(point);
}

export function resolveCity(place?: Place | null): string | null {
  if (!place) return null;
  if (hasCoords(place)) {
    let best: { id: string; km: number } | null = null;
    for (const city of CITIES) {
      const km = haversineKm({ lat: place.lat!, lng: place.lng! }, { lat: city.lat, lng: city.lng });
      if (km <= getSettingsSync().cityRadiusKm && (!best || km < best.km)) best = { id: city.id, km };
    }
    if (best) return best.id;
  }
  const text = (place.address || "").toLowerCase();
  if (!text) return null;
  for (const city of CITIES) {
    if (city.names.some((name) => text.includes(name))) return city.id;
  }
  return null;
}

export function sameCity(a?: Place | null, b?: Place | null) {
  const left = resolveCity(a);
  const right = resolveCity(b);
  return Boolean(left && right && left === right);
}

export function cityRoles(role?: string | null) {
  return role === "customer" || role === "delivery";
}

export function withinClaimRange(rider?: Place | null, hotel?: Place | null, rangeKm = CLAIM_RANGE_KM) {
  if (!hasCoords(rider) || !hasCoords(hotel)) return false;
  return haversineKm(rider, hotel) <= rangeKm;
}

export type RouteInfo = {
  km: number;
  minutes: number;
  geometry: [number, number][];
};

export async function fetchDrivingRoute(from: LatLng, to: LatLng): Promise<RouteInfo> {
  const response = await fetch(`/api/geo/route?fromLat=${from.lat}&fromLng=${from.lng}&toLat=${to.lat}&toLng=${to.lng}`);
  if (!response.ok) {
    const km = haversineKm(from, to) * 1.25;
    return { km, minutes: estimateMinutes(km), geometry: [] };
  }
  return response.json() as Promise<RouteInfo>;
}

export type GpsErrorKey = "home.gpsDenied" | "home.gpsTimeout" | "home.gpsUnsupported";

export function gpsErrorKey(error: unknown): GpsErrorKey {
  const code = typeof error === "object" && error && "code" in error ? Number((error as { code: number }).code) : 3;
  if (code === 1) return "home.gpsDenied";
  if (code === 0) return "home.gpsUnsupported";
  return "home.gpsTimeout";
}

export function readBrowserLocation(options: PositionOptions): Promise<LatLng> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(Object.assign(new Error("unsupported"), { code: 0 }));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
      (error) => reject(error),
      options,
    );
  });
}

export async function readBrowserLocationWithFallback() {
  try {
    return await readBrowserLocation({ enableHighAccuracy: true, timeout: 12000, maximumAge: 60_000 });
  } catch (error) {
    const key = gpsErrorKey(error);
    if (key === "home.gpsDenied" || key === "home.gpsUnsupported") throw error;
    return readBrowserLocation({ enableHighAccuracy: false, timeout: 20000, maximumAge: 300_000 });
  }
}
