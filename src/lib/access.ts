import { hotelIdFor } from "./serializers";
import type { Session } from "./auth";

export async function requireHotelScope(session: Session, hotelId: string) {
  if (session.role === "admin") return;
  const assigned = await hotelIdFor(session.id, session.hotelId);
  if (!assigned || assigned !== hotelId) {
    throw Object.assign(new Error("This record belongs to another hotel"), { status: 403 });
  }
}

export async function listHotelId(session: Session, requested?: string | null) {
  if (session.role === "admin") return requested || undefined;
  if (session.role === "customer" || session.role === "delivery") {
    return requested || null;
  }
  const assigned = await hotelIdFor(session.id, session.hotelId);
  if (!assigned) return null;
  if (requested && requested !== assigned) {
    throw Object.assign(new Error("This record belongs to another hotel"), { status: 403 });
  }
  return assigned;
}
