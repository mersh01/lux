import { randomUUID } from "crypto";
import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelIdFor, orderDto, orderInclude } from "@/lib/serializers";
import { mePayload } from "@/lib/me";
import { hotelAudience, notifyUsers } from "@/lib/notify";
import { viewerPlace, visibleJob } from "@/lib/placeFilter";
import { sameCity } from "@/lib/geo";
import { getSettings } from "@/lib/settings";
import { canRiderServeHotel, isOrderType } from "@/lib/fulfillment";
import {
  allowSimulatedPay,
  appOrigin,
  chapaPaymentOptions,
  digitalAvailable,
  initializeChapa,
  isDigital,
  isPaymentMethod,
  orderKitchenStatus,
} from "@/lib/payment";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const unassigned = searchParams.get("unassigned") === "1";
    const mine = searchParams.get("mine") === "1";
    const where: Record<string, unknown> = {};
    if (session.role === "customer") where.customerId = session.id;
    else if (session.role === "delivery") {
      if (searchParams.get("active") === "1") {
        where.riderId = session.id;
        where.status = "delivering";
      } else if (mine) where.riderId = session.id;
      else if (unassigned) {
        where.status = "ready";
        where.type = "delivery";
        where.riderId = null;
      } else {
        where.OR = [{ riderId: session.id }, { status: "ready", type: "delivery", riderId: null }];
      }
    } else if (session.role === "hotel_owner" || session.role === "hotel_staff") {
      const hotelId = await hotelIdFor(session.id, session.hotelId);
      if (!hotelId) return Response.json([]);
      where.hotelId = hotelId;
    }
    if (status === "pending") {
      where.status = { in: ["pending", "pending_payment"] };
    } else if (status) {
      where.status = status;
    }
    const orders = await prisma.order.findMany({
      where,
      include: orderInclude,
      orderBy: { createdAt: "desc" },
    });
    if (session.role === "delivery") {
      const rider = await viewerPlace(session.id);
      const settings = await getSettings();
      const visible = orders.filter((order) => {
        if (order.riderId === session.id) return true;
        if (order.status === "ready" && !order.riderId && order.type === "delivery") {
          return (
            visibleJob(rider, order.hotel, settings.claimRangeKm) &&
            canRiderServeHotel(rider?.hotelId, { id: order.hotelId, deliveryMode: order.hotel.deliveryMode })
          );
        }
        return false;
      });
      return Response.json(visible.map(orderDto));
    }
    return Response.json(orders.map(orderDto));
  } catch (error) {
    return catchRoute(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession(["customer"]);
    const body = (await request.json()) as {
      type?: string;
      address?: string;
      lat?: number;
      lng?: number;
      paymentMethod?: string;
      tableToken?: string;
    };
    const fulfillment = isOrderType(body.type) ? body.type : "delivery";
    const method = isPaymentMethod(body.paymentMethod) ? body.paymentMethod : "cash";
    if (isDigital(method) && !digitalAvailable() && !allowSimulatedPay()) {
      return jsonError("payment.unavailable", 400);
    }
    const user = await prisma.user.findUnique({ where: { id: session.id } });
    const cart = await prisma.cartItem.findMany({
      where: { userId: session.id },
      include: {
        item: {
          include: {
            hotel: { select: orderInclude.hotel.select },
          },
        },
      },
    });
    if (cart.length === 0) return jsonError("Cart is empty", 400);
    if (cart.some((row) => row.item.hotel.comingSoon)) {
      return jsonError("comingSoon", 400);
    }
    const table = body.tableToken
      ? await prisma.diningTable.findFirst({
          where: { token: body.tableToken, active: true },
          include: { hotel: { select: { id: true } } },
        })
      : null;
    if (fulfillment === "dine-in" && body.tableToken && !table) {
      return jsonError("table.invalid", 400);
    }
    if (fulfillment === "dine-in" && table && cart.some((row) => row.item.hotelId !== table.hotelId)) {
      return jsonError("table.otherHotel", 400);
    }
    if (fulfillment === "delivery" && cart.some((row) => row.item.hotel.acceptsDelivery === false)) {
      return jsonError("fulfill.noDelivery", 400);
    }
    if (fulfillment === "pickup" && cart.some((row) => row.item.hotel.acceptsPickup === false)) {
      return jsonError("fulfill.noPickup", 400);
    }
    if (fulfillment === "dine-in" && cart.some((row) => row.item.hotel.acceptsDineIn === false)) {
      return jsonError("fulfill.noDineIn", 400);
    }
    const customerPlace = { lat: user?.lat, lng: user?.lng, address: body.address?.trim() || user?.address || "" };
    const seated = fulfillment === "dine-in" && Boolean(table);
    if (!seated && cart.some((row) => !sameCity(customerPlace, row.item.hotel))) {
      return jsonError("city.blocked", 400);
    }
    const groups = new Map<string, typeof cart>();
    for (const row of cart) {
      const hotelId = row.item.hotelId;
      const lines = groups.get(hotelId) ?? [];
      lines.push(row);
      groups.set(hotelId, lines);
    }
    const address = body.address?.trim() || user?.address || "";
    if (fulfillment === "delivery" && !address) {
      return jsonError("Add a delivery address on your profile before checkout", 400);
    }
    const dropoffLat = Number(body.lat) || user?.lat || 0;
    const dropoffLng = Number(body.lng) || user?.lng || 0;
    const kitchen = orderKitchenStatus(method);
    const paymentRef = isDigital(method) ? `lux-${randomUUID()}` : "";
    const created = await prisma.$transaction(async (tx) => {
      const last = await tx.order.findFirst({ orderBy: { number: "desc" }, select: { number: true } });
      let number = (last?.number ?? 100) + 1;
      const orders = [];
      for (const [hotelId, lines] of groups) {
        const total = lines.reduce((sum, row) => sum + row.item.price * row.quantity, 0);
        const order = await tx.order.create({
          data: {
            number,
            hotelId,
            customerId: session.id,
            status: kitchen.status,
            type: fulfillment,
            address: fulfillment === "delivery" ? address : "",
            dropoffLat: fulfillment === "delivery" ? dropoffLat : 0,
            dropoffLng: fulfillment === "delivery" ? dropoffLng : 0,
            tableCode: table && table.hotelId === hotelId ? table.token : "",
            tableLabel: table && table.hotelId === hotelId ? table.label : "",
            total,
            paymentMethod: method,
            paymentStatus: kitchen.paymentStatus,
            paymentRef,
            items: {
              create: lines.map((row) => ({
                menuItemId: row.item.id,
                name: row.item.name,
                nameAm: row.item.nameAm || "",
                nameOm: row.item.nameOm || "",
                quantity: row.quantity,
                price: row.item.price,
              })),
            },
            events: {
              create: {
                event: "created",
                toStatus: "pending",
                actorId: session.id,
                actorRole: "customer",
                note: `${fulfillment}:${method}`,
              },
            },
          },
          include: orderInclude,
        });
        orders.push(order);
        number += 1;
      }
      await tx.cartItem.deleteMany({ where: { userId: session.id } });
      return orders;
    });
    if (!isDigital(method)) {
      for (const order of created) {
        await notifyUsers(await hotelAudience(order.hotelId), {
          key: "notify.orderCreated",
          params: { number: order.number, name: order.hotel?.name ?? "" },
          href: "/hotel/orders",
          kind: "order",
        });
      }
    }
    let checkoutUrl: string | undefined;
    if (isDigital(method) && digitalAvailable() && user) {
      const amount = created.reduce((sum, order) => sum + order.total, 0);
      checkoutUrl = await initializeChapa({
        amount,
        email: user.email,
        firstName: user.name.split(" ")[0] || "Guest",
        txRef: paymentRef,
        returnUrl: `${appOrigin(request)}/customer/orders?pay=${encodeURIComponent(paymentRef)}`,
        callbackUrl: `${appOrigin(request)}/api/payments/webhook`,
        paymentOptions: chapaPaymentOptions(method),
      });
    }
    return Response.json({
      orders: created.map(orderDto),
      order: orderDto(created[0]),
      checkoutUrl,
      simulate: isDigital(method) && !digitalAvailable() && allowSimulatedPay(),
      paymentRef: paymentRef || undefined,
      me: await mePayload(session.id),
    });
  } catch (error) {
    return catchRoute(error);
  }
}
