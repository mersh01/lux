import { requireSession } from "./auth";
import { prisma } from "./prisma";
import { hotelIdFor } from "./serializers";
import type { Role } from "./types";

export async function hotelActor(roles?: Role[]) {
  const session = await requireSession(roles);
  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: { role: true, staffRole: true, hotelId: true, permissions: true },
  });
  const hotelId = await hotelIdFor(session.id, session.hotelId);
  return {
    ...session,
    staffRole: user?.staffRole || "",
    permissions: user?.permissions || "",
    assignedHotelId: hotelId,
  };
}
