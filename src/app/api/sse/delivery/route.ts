import { catchRoute, jsonError, readSession } from "@/lib/auth";
import { sseResponse } from "@/lib/sse";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const session = await readSession();
    if (!session) {
      return jsonError("Unauthorized", 401);
    }

    if (session.role !== "delivery" && session.role !== "admin") {
      return jsonError("Not allowed for this role", 403);
    }

    // Use rider-specific channel; job broadcasts go to delivery:all
    // For now, use rider's personal channel and have server publish to both
    return sseResponse(`delivery:${session.id}`);
  } catch (error) {
    return catchRoute(error);
  }
}
