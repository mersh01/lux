import { prisma } from "./prisma";
import { CLAIM_RANGE_KM, cityRoles, hasCoords, sameCity, withinClaimRange } from "./geo";

type PlaceViewer = {
  role?: string | null;
  lat?: number | null;
  lng?: number | null;
  address?: string | null;
  hotelId?: string | null;
};

export async function viewerPlace(userId?: string | null) {
  if (!userId) return null;
  return prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, lat: true, lng: true, address: true, hotelId: true },
  });
}

export function coordsFromUrl(url: string) {
  const query = new URL(url).searchParams;
  const lat = Number(query.get("lat"));
  const lng = Number(query.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !lat || !lng) return null;
  return { lat, lng };
}

export function livePlace(viewer: PlaceViewer | null, live?: { lat: number; lng: number } | null): PlaceViewer | null {
  // Prefer live GPS from the request when present; otherwise keep the profile pin.
  // Do not wipe coords — that hid every restaurant/menu for signed-in app users.
  if (live) return { ...(viewer ?? {}), lat: live.lat, lng: live.lng, address: "" };
  return viewer;
}

export function visibleInCity(viewer: PlaceViewer | null, place: { lat?: number | null; lng?: number | null; address?: string | null }) {
  if (!viewer || !cityRoles(viewer.role)) return true;
  // No location yet → allow browse (home / restaurant menu). City filter applies once a pin exists.
  if (!hasCoords(viewer)) return true;
  return sameCity({ lat: viewer.lat, lng: viewer.lng, address: "" }, place);
}

export function visibleJob(
  rider: { role?: string | null; lat?: number | null; lng?: number | null; address?: string | null } | null,
  hotel: { lat?: number | null; lng?: number | null; address?: string | null },
  rangeKm = CLAIM_RANGE_KM,
) {
  return visibleInCity(rider, hotel) && withinClaimRange(rider, hotel, rangeKm);
}
