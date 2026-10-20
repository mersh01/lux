import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelIdFor } from "@/lib/serializers";
import { canRiderServeHotel } from "@/lib/fulfillment";
import { normalizeStaffRole } from "@/lib/staffRole";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  try {
    const session = await requireSession(["hotel_owner", "hotel_staff", "admin"]);
    const { id } = await ctx.params;

    // Validate: user is hotel owner/manager/admin
    if (session.role === "hotel_staff") {
      const user = await prisma.user.findUnique({
        where: { id: session.id },
        select: { staffRole: true },
      });
      if (normalizeStaffRole(user?.staffRole) !== "manager") {
        return jsonError("Not allowed for this role", 403);
      }
    }

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        hotel: {
          select: {
            id: true,
            deliveryMode: true,
          },
        },
      },
    });

    if (!order) {
      return jsonError("Order not found", 404);
    }

    // Validate: order belongs to user's hotel
    if (session.role !== "admin") {
      const userHotelId = await hotelIdFor(session.id, session.hotelId);
      if (!userHotelId || order.hotelId !== userHotelId) {
        return jsonError("This order belongs to another hotel", 403);
      }
    }

    // Query riders where role='delivery'
    const riders = await prisma.user.findMany({
      where: { role: "delivery" },
      select: {
        id: true,
        name: true,
        phone: true,
        hotelId: true,
      },
      orderBy: { name: "asc" },
    });

    // Filter using canRiderServeHotel
    const eligible = riders.filter((rider) =>
      canRiderServeHotel(rider.hotelId, { id: order.hotelId, deliveryMode: order.hotel?.deliveryMode })
    );

    return Response.json(eligible);
  } catch (error) {
    return catchRoute(error);
  }
}
