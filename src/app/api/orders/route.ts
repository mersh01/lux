import { catchRoute, jsonError, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelIdFor, orderDto, orderInclude } from "@/lib/serializers";
import { mePayload } from "@/lib/me";
import { viewerPlace, visibleJob } from "@/lib/placeFilter";
import { sameCity } from "@/lib/geo";
import { getSettings, platformDeliveryFee } from "@/lib/settings";
import {
  availableOrderTypes,
  canRiderServeHotel,
  hotelFulfillFlags,
  intersectFulfillFlags,
  isOrderType,
} from "@/lib/fulfillment";
import {
  appOrigin,
  chapaPaymentOptions,
  digitalAvailable,
  initializeChapa,
  orderKitchenStatus,
} from "@/lib/payment";
import { channelFromOrderSource, chapaReturnUrl, paymentRefForSource } from "@/lib/chapaReturn";
import { hotelAcceptsChannel, resolveOrderSource } from "@/lib/orderChannels";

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
      paymentEmail?: string;
      source?: string;
      /** App / client-side carts send lines here instead of using the server cart. */
      items?: { menuItemId?: string; quantity?: number }[];
    };
    const fulfillment = isOrderType(body.type) ? body.type : "delivery";
    const orderSource = resolveOrderSource({
      tableToken: body.tableToken,
      headerClient: request.headers.get("x-lux-client"),
      bodySource: body.source,
    });
    // Customer food orders are Chapa-only — pay before kitchen sees the ticket.
    const method = "chapa" as const;
    if (!digitalAvailable()) {
      return jsonError("payment.unavailable", 400);
    }
    let user = await prisma.user.findUnique({ where: { id: session.id } });
    if (!user) return jsonError("Please sign in", 401);
    const payEmail = body.paymentEmail?.trim().toLowerCase();
    const needsPayEmail = user.email.endsWith("@guest.lux");
    if (needsPayEmail) {
      if (!payEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payEmail)) {
        return jsonError("checkout.emailRequired", 400);
      }
      user = await prisma.user.update({ where: { id: user.id }, data: { email: payEmail } });
    }
    const chapaEmail = user.email;
    const cartInclude = {
      item: {
        include: {
          hotel: { select: orderInclude.hotel.select },
        },
      },
    } as const;
    const bodyLines = Array.isArray(body.items)
      ? body.items
          .map((row) => ({
            menuItemId: typeof row.menuItemId === "string" ? row.menuItemId.trim() : "",
            quantity: Math.max(0, Math.floor(Number(row.quantity) || 0)),
          }))
          .filter((row) => row.menuItemId && row.quantity > 0)
      : [];

    type CartRow = {
      menuItemId: string;
      quantity: number;
      item: {
        id: string;
        hotelId: string;
        name: string;
        nameAm: string | null;
        nameOm: string | null;
        price: number;
        hotel: {
          id: string;
          comingSoon: boolean;
          deliveryMode: string | null;
          lat: number | null;
          lng: number | null;
          address: string | null;
          orderChannels: string | null;
          [key: string]: unknown;
        };
      };
    };

    let cart: CartRow[];
    if (bodyLines.length > 0) {
      const menuItems = await prisma.menuItem.findMany({
        where: { id: { in: [...new Set(bodyLines.map((row) => row.menuItemId))] } },
        include: cartInclude.item.include,
      });
      const byId = new Map(menuItems.map((item) => [item.id, item]));
      cart = [];
      for (const row of bodyLines) {
        const item = byId.get(row.menuItemId);
        if (!item) continue;
        cart.push({ menuItemId: item.id, quantity: row.quantity, item });
      }
    } else {
      const serverCart = await prisma.cartItem.findMany({
        where: { userId: session.id },
        include: cartInclude,
      });
      cart = serverCart.map((row) => ({
        menuItemId: row.menuItemId,
        quantity: row.quantity,
        item: row.item,
      }));
    }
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
    const settings = await getSettings();
    const hotelFlags = intersectFulfillFlags(cart.map((row) => hotelFulfillFlags(row.item.hotel)));
    const restaurantIds = new Set(cart.map((row) => row.item.hotelId));
    const tableSession = Boolean(body.tableToken?.trim());
    const allowedTypes = availableOrderTypes({
      hotelFlags,
      platform: settings,
      restaurantCount: restaurantIds.size,
      tableSession,
    });
    if (!allowedTypes.includes(fulfillment)) {
      if (fulfillment === "delivery") return jsonError("fulfill.noDelivery", 400);
      if (fulfillment === "pickup") return jsonError("fulfill.noPickup", 400);
      return jsonError("fulfill.noDineIn", 400);
    }
    for (const row of cart) {
      if (!hotelAcceptsChannel(row.item.hotel, orderSource)) {
        return jsonError(`channel.${orderSource}Off`, 400);
      }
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
    const paymentRef = paymentRefForSource(orderSource);
    const created = await prisma.$transaction(
      async (tx) => {
        const last = await tx.order.findFirst({ orderBy: { number: "desc" }, select: { number: true } });
        let number = (last?.number ?? 100) + 1;
        const orders = [];
        for (const [hotelId, lines] of groups) {
          const itemsTotal = lines.reduce((sum, row) => sum + row.item.price * row.quantity, 0);
          const deliveryFee = platformDeliveryFee(
            itemsTotal,
            fulfillment,
            lines[0]?.item.hotel.deliveryMode,
            settings,
          );
          const total = itemsTotal + deliveryFee;
          const order = await tx.order.create({
            data: {
              number,
              hotelId,
              customerId: session.id,
              status: kitchen.status,
              type: fulfillment,
              source: orderSource,
              address: fulfillment === "delivery" ? address : "",
              dropoffLat: fulfillment === "delivery" ? dropoffLat : 0,
              dropoffLng: fulfillment === "delivery" ? dropoffLng : 0,
              tableCode: table && table.hotelId === hotelId ? table.token : "",
              tableLabel: table && table.hotelId === hotelId ? table.label : "",
              total,
              deliveryFee,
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
                  note: `${orderSource}:${fulfillment}:${method}`,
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
      },
      { maxWait: 15_000, timeout: 20_000 },
    );
    // Kitchen is notified only after Chapa marks the payment paid.
    const amount = created.reduce((sum, order) => sum + order.total, 0);
    const checkoutUrl = await initializeChapa({
      amount,
      email: chapaEmail,
      firstName: user.name.split(" ")[0] || "Guest",
      phone: user.phone || undefined,
      txRef: paymentRef,
      returnUrl: chapaReturnUrl(appOrigin(request), channelFromOrderSource(orderSource), paymentRef),
      callbackUrl: `${appOrigin(request)}/api/payments/webhook`,
      paymentOptions: chapaPaymentOptions(method),
    });
    return Response.json({
      orders: created.map(orderDto),
      order: orderDto(created[0]),
      checkoutUrl,
      paymentRef,
      me: await mePayload(session.id),
    });
  } catch (error) {
    return catchRoute(error);
  }
}
