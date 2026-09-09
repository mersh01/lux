import { prisma } from "./prisma";
import { CLAIM_RANGE_KM, cityRoles, sameCity, withinClaimRange } from "./geo";

export async function viewerPlace(userId?: string | null) {
  if (!userId) return null;
  return prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, lat: true, lng: true, address: true, hotelId: true },
  });
}

export function visibleInCity(
  viewer: { role?: string | null; lat?: number | null; lng?: number | null; address?: string | null } | null,
  place: { lat?: number | null; lng?: number | null; address?: string | null },
) {
  if (!viewer || !cityRoles(viewer.role)) return true;
  return sameCity(viewer, place);
}

export function visibleJob(
  rider: { role?: string | null; lat?: number | null; lng?: number | null; address?: string | null } | null,
  hotel: { lat?: number | null; lng?: number | null; address?: string | null },
  rangeKm = CLAIM_RANGE_KM,
) {
  return visibleInCity(rider, hotel) && withinClaimRange(rider, hotel, rangeKm);
}
