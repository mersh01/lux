import { catchRoute, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelDto, hotelIdFor, hotelInclude, orderDto, orderInclude } from "@/lib/serializers";
import { riderPay } from "@/lib/commerce";
import { countsTowardRevenue, isOpenOrderStatus } from "@/lib/orderWorkflow";

export async function GET() {
  try {
    const session = await requireSession();
    if (session.role === "admin") {
      const [hotels, users, orders, rooms] = await Promise.all([
        prisma.hotel.count(),
        prisma.user.count(),
        prisma.order.findMany({
          include: orderInclude,
          orderBy: { createdAt: "desc" },
        }),
        prisma.room.findMany(),
      ]);
      const live = orders.filter((order) => isOpenOrderStatus(order.status));
      return Response.json({
        hotels,
        users,
        liveOrders: live.length,
        gmv: orders.filter(countsTowardRevenue).reduce((sum, order) => sum + order.total, 0),
        occupied: rooms.filter((room) => room.status === "occupied").length,
        rooms: rooms.length,
        recentOrders: live.slice(0, 6).map(orderDto),
      });
    }
    if (session.role === "delivery") {
      const orders = await         prisma.order.findMany({
          where: { riderId: session.id, status: "completed" },
          include: orderInclude,
          orderBy: { createdAt: "desc" },
        });
      const payout = orders.reduce((sum, order) => sum + riderPay(order.total), 0);
      return Response.json({
        completed: orders.length,
        payout,
        orders: orders.map(orderDto),
      });
    }
    if (session.role === "hotel_owner" || session.role === "hotel_staff") {
      const hotelId = await hotelIdFor(session.id, session.hotelId);
      if (!hotelId) {
        return Response.json({ openTickets: 0, revenue: 0, occupied: 0, rooms: 0, bookings: 0, recentOrders: [], hotel: null });
      }
      const [hotel, orders, rooms, bookings] = await Promise.all([
        prisma.hotel.findUnique({ where: { id: hotelId }, include: hotelInclude }),
        prisma.order.findMany({
          where: { hotelId },
          include: orderInclude,
          orderBy: { createdAt: "desc" },
        }),
        prisma.room.findMany({ where: { hotelId } }),
        prisma.booking.count({ where: { hotelId } }),
      ]);
      const open = orders.filter((order) => isOpenOrderStatus(order.status));
      return Response.json({
        hotel: hotel ? await hotelDto(hotel, session.id) : null,
        openTickets: open.length,
        revenue: orders.filter(countsTowardRevenue).reduce((sum, order) => sum + order.total, 0),
        occupied: rooms.filter((room) => room.status === "occupied").length,
        rooms: rooms.length,
        bookings,
        recentOrders: open.slice(0, 5).map(orderDto),
      });
    }
    return Response.json({});
  } catch (error) {
    return catchRoute(error);
  }
}
