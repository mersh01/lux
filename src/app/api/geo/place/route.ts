import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { cityDisplayName, nominatimLabel, type NominatimAddress } from "@/lib/geo";

export async function GET(request: Request) {
  try {
    await requireSession();
    const { searchParams } = new URL(request.url);
    const lat = Number(searchParams.get("lat"));
    const lng = Number(searchParams.get("lng"));
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return jsonError("Valid coordinates are required", 400);
    }
    const fallback = cityDisplayName({ lat, lng });
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=jsonv2&zoom=16&addressdetails=1`;
    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent": "Lux-delivery-hotel/1.0",
          Accept: "application/json",
        },
        cache: "no-store",
      });
      if (!response.ok) return Response.json({ address: fallback });
      const payload = (await response.json()) as { address?: NominatimAddress };
      return Response.json({ address: nominatimLabel(payload.address) || fallback });
    } catch {
      return Response.json({ address: fallback });
    }
  } catch (error) {
    return catchRoute(error);
  }
}
