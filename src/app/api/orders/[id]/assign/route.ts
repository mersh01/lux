import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelIdFor, orderDto, orderInclude } from "@/lib/serializers";
import { canRiderServeHotel } from "@/lib/fulfillment";
import { normalizeStaffRole } from "@/lib/staffRole";
import { recordOrderEvent } from "@/lib/orderWorkflow";
import { notifyCustomerOrderUpdate, notifyHotelOrderUpdate, notifyRiderUpdate } from "@/lib/sse";
import { notifyUsers } from "@/lib/notify";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, ctx: Ctx) {
  try {
    const session = await requireSession(["hotel_owner", "hotel_staff", "admin"]);
    const { id } = await ctx.params;
    const body = (await request.json()) as { riderId?: string };

    if (!body?.riderId || typeof body.riderId !== "string") {
      return jsonError("riderId is required", 400);
    }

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

    // Find order
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        hotel: {
          select: {
            id: true,
            deliveryMode: true,
            assignmentMode: true,
            ownerId: true,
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

    // Validate: order status is 'ready' and type is 'delivery'
    if (order.status !== "ready" || order.type !== "delivery") {
      return jsonError("Order must be ready and for delivery", 400);
    }

    // Validate: hotel's assignmentMode allows manual assignment
    const assignmentMode = order.hotel?.assignmentMode || "both";
    if (assignmentMode === "self_claim") {
      return jsonError("Manual assignment is disabled for this restaurant", 400);
    }

    // Validate: rider exists and can serve this hotel (use canRiderServeHotel)
    const rider = await prisma.user.findUnique({
      where: { id: body.riderId },
      select: { id: true, name: true, phone: true, role: true, hotelId: true },
    });

    if (!rider || rider.role !== "delivery") {
      return jsonError("Rider not found or not a delivery rider", 404);
    }

    if (!canRiderServeHotel(rider.hotelId, { id: order.hotelId, deliveryMode: order.hotel.deliveryMode })) {
      return jsonError("Rider cannot serve this restaurant", 400);
    }

    // Update order: set riderId, status to 'delivering', assignedByHotel=true, add timestamps
    let updated;
    try {
      updated = await prisma.order.update({
        where: { id, status: "ready", riderId: null },
        data: {
          riderId: rider.id,
          status: "delivering",
          assignedByHotel: true,
          deliveringAt: new Date(),
        },
        include: orderInclude,
      });
    } catch {
      return jsonError("Order is no longer available for assignment", 409);
    }

    // Record order event
    const actorRole = session.role === "hotel_staff" ? "hotel_staff:manager" : session.role;
    await recordOrderEvent({
      orderId: id,
      event: "assigned",
      fromStatus: "ready",
      toStatus: "delivering",
      actorId: session.id,
      actorRole,
      note: rider.name ? `Assigned to ${rider.name}` : "",
    });

    // Publish SSE events
    notifyHotelOrderUpdate(order.hotelId, {
      id: updated.id,
      status: updated.status,
      number: updated.number,
    });
    notifyCustomerOrderUpdate(order.customerId, {
      id: updated.id,
      status: updated.status,
      number: updated.number,
    });
    notifyRiderUpdate(rider.id, "job:assigned", {
      id: updated.id,
      number: updated.number,
      status: updated.status,
      hotelId: order.hotelId,
      address: updated.address,
    });

    // User notifications
    await notifyUsers([rider.id], {
      key: "notify.jobReady",
      params: { number: order.number },
      href: "/delivery",
      kind: "order",
    }).catch(() => {});

    await notifyUsers([order.customerId], {
      key: "notify.orderClaimed",
      params: { number: order.number, name: rider.name || "Rider" },
      href: "/customer/orders",
      kind: "order",
    }).catch(() => {});

    return Response.json(orderDto(updated));
  } catch (error) {
    return catchRoute(error);
  }
}
