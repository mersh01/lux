import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { orderDto, orderInclude } from "@/lib/serializers";
import { notifyUsers } from "@/lib/notify";
import { hasCoords, sameCity, withinClaimRange } from "@/lib/geo";
import { visibleJob } from "@/lib/placeFilter";
import { canClaimOrder, isCash } from "@/lib/payment";
import { getSettings } from "@/lib/settings";
import { hotelActor } from "@/lib/hotelActor";
import { canRiderServeHotel, needsRider } from "@/lib/fulfillment";
import {
  notifyHotelOrderUpdate,
  notifyCustomerOrderUpdate,
  notifyDeliveryNewJob,
  notifyRiderUpdate,
} from "@/lib/sse";
import {
  actorLabel,
  canActorTransition,
  canCancelOrder,
  canCollectCash,
  canRefundPayment,
  canonicalOrderStatus,
  hotelAdvanceTarget,
  recordOrderEvent,
  shouldMarkCashPaidOnComplete,
  timestampForStatus,
  type WorkflowActor,
  type WorkflowOrder,
} from "@/lib/orderWorkflow";

type Ctx = { params: Promise<{ id: string }> };

function asWorkflowOrder(order: {
  customerId: string;
  riderId: string | null;
  status: string;
  type: string;
  paymentMethod: string;
  paymentStatus: string;
}): WorkflowOrder {
  return {
    customerId: order.customerId,
    riderId: order.riderId,
    status: canonicalOrderStatus(order.status),
    type: order.type,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
  };
}

async function loadActor(session: { id: string; role: WorkflowActor["role"] }): Promise<WorkflowActor> {
  if (session.role === "hotel_owner" || session.role === "hotel_staff") {
    const actor = await hotelActor(["hotel_owner", "hotel_staff"]);
    return actor;
  }
  return { id: session.id, role: session.role };
}

export async function PATCH(request: Request, ctx: Ctx) {
  try {
    const session = await requireSession(["hotel_owner", "hotel_staff", "delivery", "admin", "customer"]);
    const { id } = await ctx.params;
    const body = (await request.json()) as {
      status?: string;
      claim?: boolean;
      advance?: boolean;
      cancel?: boolean;
      collectCash?: boolean;
      refund?: boolean;
      lat?: number;
      lng?: number;
      reason?: string;
    };
    const order = await prisma.order.findUnique({
      where: { id },
      include: { hotel: { select: orderInclude.hotel.select } },
    });
    if (!order) return jsonError("Order not found", 404);
    const workflowOrder = asWorkflowOrder(order);
    const actor = await loadActor(session);

    if (body.cancel) {
      if (!canCancelOrder(actor, workflowOrder)) {
        return jsonError(session.role === "customer" ? "orders.cannotCancel" : "Not allowed for this role", session.role === "customer" ? 400 : 403);
      }
      if (session.role === "hotel_owner" || session.role === "hotel_staff") {
        if (!actor.assignedHotelId || order.hotelId !== actor.assignedHotelId) {
          return jsonError("This order belongs to another hotel", 403);
        }
      }
      const updated = await prisma.order.update({
        where: { id },
        data: {
          status: "cancelled",
          cancelledAt: new Date(),
          cancelledBy: session.id,
          cancellationReason: body.reason?.trim() || "",
        },
        include: orderInclude,
      });
      await recordOrderEvent({
        orderId: id,
        event: "cancelled",
        fromStatus: workflowOrder.status,
        toStatus: "cancelled",
        actorId: session.id,
        actorRole: actorLabel(actor),
        note: body.reason?.trim() || "",
      });
      notifyHotelOrderUpdate(order.hotelId, { id, status: "cancelled", number: order.number });
      notifyCustomerOrderUpdate(order.customerId, { id, status: "cancelled", number: order.number });
      return Response.json(orderDto(updated));
    }

    if (body.refund) {
      if (!canRefundPayment(actor, workflowOrder)) return jsonError("Not allowed for this role", 403);
      const updated = await prisma.order.update({
        where: { id },
        data: { paymentStatus: "refunded" },
        include: orderInclude,
      });
      await recordOrderEvent({
        orderId: id,
        event: "payment_refunded",
        fromStatus: order.paymentStatus,
        toStatus: "refunded",
        actorId: session.id,
        actorRole: actorLabel(actor),
      });
      return Response.json(orderDto(updated));
    }

    if (body.collectCash) {
      if (!canCollectCash(actor, workflowOrder)) return jsonError("Not allowed for this role", 403);
      if (session.role === "hotel_owner" || session.role === "hotel_staff") {
        if (!actor.assignedHotelId || order.hotelId !== actor.assignedHotelId) {
          return jsonError("This order belongs to another hotel", 403);
        }
      }
      const updated = await prisma.order.update({
        where: { id },
        data: { paymentStatus: "paid", paidAt: new Date() },
        include: orderInclude,
      });
      await recordOrderEvent({
        orderId: id,
        event: "payment_cash",
        fromStatus: "unpaid",
        toStatus: "paid",
        actorId: session.id,
        actorRole: actorLabel(actor),
      });
      return Response.json(orderDto(updated));
    }

    if (session.role === "customer") return jsonError("Not allowed for this role", 403);

    if (body.claim) {
      if (session.role !== "delivery") return jsonError("Only riders can claim jobs", 403);
      if (order.type !== "delivery" || !canClaimOrder(order)) return jsonError("This job is not available", 400);
      const rider = await prisma.user.findUnique({
        where: { id: session.id },
        select: { name: true, lat: true, lng: true, address: true, hotelId: true },
      });
      if (!canRiderServeHotel(rider?.hotelId, { id: order.hotelId, deliveryMode: order.hotel.deliveryMode })) {
        return jsonError("delivery.notYourFleet", 400);
      }
      const settings = await getSettings();
      const riderPlace = {
        lat: typeof body.lat === "number" ? body.lat : rider?.lat,
        lng: typeof body.lng === "number" ? body.lng : rider?.lng,
        address: rider?.address,
      };
      if (!hasCoords(riderPlace)) return jsonError("delivery.needLocation", 400);
      if (!sameCity(riderPlace, order.hotel)) {
        return jsonError("delivery.otherCity", 400);
      }
      if (!withinClaimRange(riderPlace, order.hotel, settings.claimRangeKm)) {
        return jsonError("delivery.tooFar", 400);
      }
      if (typeof body.lat === "number" && typeof body.lng === "number") {
        await prisma.user.update({ where: { id: session.id }, data: { lat: body.lat, lng: body.lng } });
      }
      const claimed = await prisma.order.updateMany({
        where: { id, status: "ready", riderId: null },
        data: { riderId: session.id, status: "delivering", deliveringAt: new Date() },
      });
      if (claimed.count === 0) return jsonError("This job is not available", 400);
      await recordOrderEvent({
        orderId: id,
        event: "claimed",
        fromStatus: "ready",
        toStatus: "delivering",
        actorId: session.id,
        actorRole: "delivery",
        note: rider?.name ?? "",
      });
      const updated = await prisma.order.findUniqueOrThrow({
        where: { id },
        include: orderInclude,
      });
      await notifyUsers([order.customerId], {
        key: "notify.orderClaimed",
        params: { number: order.number, name: rider?.name ?? "Rider" },
        href: "/customer/orders",
        kind: "order",
      });
      notifyHotelOrderUpdate(order.hotelId, { id, status: "delivering", number: order.number });
      notifyCustomerOrderUpdate(order.customerId, { id, status: "delivering", number: order.number });
      return Response.json(orderDto(updated));
    }

    if (session.role === "hotel_owner" || session.role === "hotel_staff") {
      if (!actor.assignedHotelId || order.hotelId !== actor.assignedHotelId) {
        return jsonError("This order belongs to another hotel", 403);
      }
    }

    let status = body.status;
    if (body.advance) {
      status = hotelAdvanceTarget(workflowOrder) ?? undefined;
      if (!status) return jsonError("This order cannot be advanced", 400);
    }
    if (!status) return jsonError("status is required", 400);
    if (status === "pending_payment") status = "pending";
    if (!canActorTransition(actor, workflowOrder, status)) {
      return jsonError("Invalid status", 400);
    }
    if (
      session.role === "delivery" &&
      status === "completed" &&
      (typeof body.lat !== "number" ||
        typeof body.lng !== "number" ||
        !Number.isFinite(body.lat) ||
        !Number.isFinite(body.lng) ||
        body.lat < -90 ||
        body.lat > 90 ||
        body.lng < -180 ||
        body.lng > 180)
    ) {
      return jsonError("delivery.needLocation", 400);
    }

    const markPaid = status === "completed" && isCash(order.paymentMethod) && shouldMarkCashPaidOnComplete(actor, workflowOrder);
    const updated = await prisma.order.update({
      where: { id },
      data: {
        status,
        ...timestampForStatus(status),
        ...(markPaid ? { paymentStatus: "paid", paidAt: new Date() } : {}),
      },
      include: orderInclude,
    });
    if (session.role === "delivery" && status === "completed") {
      await prisma.user.update({
        where: { id: session.id },
        data: { lat: body.lat, lng: body.lng },
      });
    }
    await recordOrderEvent({
      orderId: id,
      event: "status_changed",
      fromStatus: workflowOrder.status,
      toStatus: status,
      actorId: session.id,
      actorRole: actorLabel(actor),
    });
    if (markPaid) {
      await recordOrderEvent({
        orderId: id,
        event: "payment_cash",
        fromStatus: "unpaid",
        toStatus: "paid",
        actorId: session.id,
        actorRole: actorLabel(actor),
      });
    }
    await notifyUsers([order.customerId], {
      key: "notify.orderStatus",
      params: { number: order.number, status },
      href: "/customer/orders",
      kind: "order",
    });
    if (status === "ready" && needsRider(order.type)) {
      const hotel = order.hotel ?? (await prisma.hotel.findUnique({ where: { id: order.hotelId } }));
      const settings = await getSettings();
      const riders = await prisma.user.findMany({
        where: { role: "delivery" },
        select: { id: true, lat: true, lng: true, address: true, role: true, hotelId: true },
      });
      await notifyUsers(
        riders
          .filter(
            (row) =>
              visibleJob(row, hotel, settings.claimRangeKm) &&
              canRiderServeHotel(row.hotelId, { id: order.hotelId, deliveryMode: hotel?.deliveryMode }),
          )
          .map((row) => row.id),
        {
          key: "notify.jobReady",
          params: { number: order.number },
          href: "/delivery",
          kind: "order",
        },
      );
    }
    notifyHotelOrderUpdate(order.hotelId, { id, status, number: order.number });
    notifyCustomerOrderUpdate(order.customerId, { id, status, number: order.number });
    if (status === "ready" && needsRider(order.type)) {
      notifyDeliveryNewJob({ id, number: order.number, hotelId: order.hotelId, address: order.address || "" });
    }
    return Response.json(orderDto(updated));
  } catch (error) {
    return catchRoute(error);
  }
}
