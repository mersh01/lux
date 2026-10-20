import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { hotelIdFor } from "@/lib/serializers";
import { sseResponse } from "@/lib/sse";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const session = await requireSession(["hotel_owner", "hotel_staff", "admin"]);

    const { searchParams } = new URL(request.url);
    const hotelIdParam = searchParams.get("hotelId");
    const hotelId =
      session.role === "admin" && hotelIdParam
        ? hotelIdParam
        : await hotelIdFor(session.id, session.hotelId);

    if (!hotelId) {
      return jsonError("No hotel assigned", 404);
    }

    return sseResponse(`hotel:${hotelId}`);
  } catch (error) {
    return catchRoute(error);
  }
}
