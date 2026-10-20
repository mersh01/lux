import { catchRoute, jsonError, readSession } from "@/lib/auth";
import { sseResponse } from "@/lib/sse";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const session = await readSession();
    if (!session) {
      return jsonError("Unauthorized", 401);
    }

    return sseResponse(`customer:${session.id}`);
  } catch (error) {
    return catchRoute(error);
  }
}
