import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { estimateMinutes, haversineKm } from "@/lib/geo";

export async function GET(request: Request) {
  try {
    await requireSession();
    const { searchParams } = new URL(request.url);
    const fromLat = Number(searchParams.get("fromLat"));
    const fromLng = Number(searchParams.get("fromLng"));
    const toLat = Number(searchParams.get("toLat"));
    const toLng = Number(searchParams.get("toLng"));
    if (![fromLat, fromLng, toLat, toLng].every((value) => Number.isFinite(value))) {
      return jsonError("Valid coordinates are required", 400);
    }
    const fallbackKm = haversineKm({ lat: fromLat, lng: fromLng }, { lat: toLat, lng: toLng }) * 1.25;
    const url = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson`;
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": "Lux-delivery-hotel/1.0" },
      });
      if (!response.ok) {
        return Response.json({ km: fallbackKm, minutes: estimateMinutes(fallbackKm), geometry: [] });
      }
      const payload = (await response.json()) as {
        routes?: { distance: number; duration: number; geometry?: { coordinates: [number, number][] } }[];
      };
      const route = payload.routes?.[0];
      if (!route) {
        return Response.json({ km: fallbackKm, minutes: estimateMinutes(fallbackKm), geometry: [] });
      }
      return Response.json({
        km: route.distance / 1000,
        minutes: Math.max(1, Math.round(route.duration / 60)),
        geometry: (route.geometry?.coordinates ?? []).map(([lng, lat]) => [lat, lng]),
      });
    } catch {
      return Response.json({ km: fallbackKm, minutes: estimateMinutes(fallbackKm), geometry: [] });
    }
  } catch (error) {
    return catchRoute(error);
  }
}
