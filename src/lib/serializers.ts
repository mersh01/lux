import type { Hotel, MenuItem, Order, Room, Booking, CartLine, Promotion, OrderStatus } from "./types";
import { prisma } from "./prisma";
import { riderPay } from "./commerce";
import { canonicalOrderStatus, hotelAdvanceTarget } from "./orderWorkflow";
import { readHotelGallery } from "./hotelGallery";
import { readReviewImages } from "./reviewImageStore";
import { parseFeatures } from "./features";
import { parseOrderChannels } from "./orderChannels";


export async function hotelDto(
  hotel: {
    id: string;
    name: string;
    nameAm: string;
    nameOm: string;
    description: string;
    descriptionAm: string;
    descriptionOm: string;
    image: string;
    address: string;
    lat: number;
    lng: number;
    packaging: string;
    kind: string;
    comingSoon: boolean;
    deliveryMode?: string;
    acceptsDelivery?: boolean;
    acceptsPickup?: boolean;
    acceptsDineIn?: boolean;
    ownerId: string;
    enabledFeatures?: string;
    orderChannels?: string | null;
    assignmentMode?: string;
    reviews?: { id?: string; rating: number; userId?: string; comment?: string }[];
    menuItems?: { category: string; _count?: { likes: number } }[];
    _count?: { menuItems: number; rooms: number; orders: number };
  },
  userId?: string | null,
): Promise<Hotel> {
  const reviews = hotel.reviews ?? [];
  const rating =
    reviews.length === 0 ? 0 : reviews.reduce((sum, row) => sum + row.rating, 0) / reviews.length;
  const categories = [...new Set((hotel.menuItems ?? []).map((item) => item.category))];
  const likeCount = (hotel.menuItems ?? []).reduce((sum, item) => sum + (item._count?.likes ?? 0), 0);
  const orderCount = hotel._count?.orders ?? 0;
  const mine = userId ? reviews.find((row) => row.userId === userId) : undefined;
  return {
    id: hotel.id,
    name: hotel.name,
    nameAm: hotel.nameAm || undefined,
    nameOm: hotel.nameOm || undefined,
    description: hotel.description,
    descriptionAm: hotel.descriptionAm || undefined,
    descriptionOm: hotel.descriptionOm || undefined,
    image: hotel.image,
    address: hotel.address,
    lat: hotel.lat || undefined,
    lng: hotel.lng || undefined,
    packaging: hotel.packaging,
    kind: hotel.kind as Hotel["kind"],
    comingSoon: hotel.comingSoon,
    deliveryMode: (hotel.deliveryMode as Hotel["deliveryMode"]) || "both",
    acceptsDelivery: hotel.acceptsDelivery !== false,
    acceptsPickup: hotel.acceptsPickup !== false,
    acceptsDineIn: hotel.acceptsDineIn !== false,
    ownerId: hotel.ownerId,
    rating: Number(rating.toFixed(1)),
    reviews: reviews.length,
    myRating: mine?.rating,
    myComment: mine?.comment || undefined,
    myImages: mine?.id ? (await readReviewImages([mine.id])).get(mine.id) : undefined,
    gallery: await readHotelGallery(hotel.id),
    orderCount,
    likeCount,
    popularity: Number((rating * reviews.length + orderCount * 2 + likeCount).toFixed(1)),
    categories,
    menuCount: hotel._count?.menuItems,
    roomCount: hotel._count?.rooms,
    enabledFeatures: parseFeatures(hotel.enabledFeatures),
    orderChannels: parseOrderChannels(hotel.orderChannels),
    assignmentMode: (hotel.assignmentMode as Hotel["assignmentMode"]) || "both",
  };
}

export function menuDto(
  item: {
    id: string;
    hotelId: string;
    name: string;
    nameAm: string;
    nameOm: string;
    price: number;
    image: string;
    category: string;
    description: string;
    descriptionAm: string;
    descriptionOm: string;
    _count?: { likes: number };
    hotel?: { name?: string; nameAm?: string; nameOm?: string; lat?: number; lng?: number; address?: string };
  },
  liked = false,
  canLike = true,
  ratingInfo?: { avgRating: number; ratingCount: number },
): MenuItem {
  return {
    id: item.id,
    hotelId: item.hotelId,
    hotelName: item.hotel?.name,
    hotelNameAm: item.hotel?.nameAm || undefined,
    hotelNameOm: item.hotel?.nameOm || undefined,
    name: item.name,
    nameAm: item.nameAm || undefined,
    nameOm: item.nameOm || undefined,
    price: item.price,
    image: item.image,
    category: item.category as MenuItem["category"],
    description: item.description,
    descriptionAm: item.descriptionAm || undefined,
    descriptionOm: item.descriptionOm || undefined,
    likes: item._count?.likes ?? 0,
    liked,
    canLike,
    avgRating: ratingInfo?.avgRating,
    ratingCount: ratingInfo?.ratingCount,
  };
}

export const orderHotelSelect = {
  name: true,
  nameAm: true,
  nameOm: true,
  lat: true,
  lng: true,
  address: true,
  comingSoon: true,
  deliveryMode: true,
  acceptsDelivery: true,
  acceptsPickup: true,
  acceptsDineIn: true,
  orderChannels: true,
  assignmentMode: true,
} as const;

export const orderInclude = {
  items: true,
  customer: { select: { name: true } },
  rider: { select: { name: true } },
  hotel: { select: orderHotelSelect },
} as const;

export function orderDto(order: {
  id: string;
  number: number;
  hotelId: string;
  customerId: string;
  riderId: string | null;
  status: string;
  type: string;
  source?: string;
  address: string;
  total: number;
  deliveryFee?: number;
  createdAt: Date;
  preparingAt?: Date | null;
  readyAt?: Date | null;
  deliveringAt?: Date | null;
  completedAt?: Date | null;
  dropoffLat?: number;
  dropoffLng?: number;
  paymentMethod?: string;
  paymentStatus?: string;
  paymentRef?: string;
  tableCode?: string;
  tableLabel?: string;
  assignedByHotel?: boolean;
  items: { menuItemId: string; name: string; nameAm: string; nameOm: string; quantity: number; price: number }[];
  hotel?: { name: string; nameAm?: string; nameOm?: string; lat?: number; lng?: number; address?: string };
  customer?: { name?: string | null } | null;
  rider?: { name?: string | null } | null;
}): Order {
  const status = canonicalOrderStatus(order.status) as OrderStatus;
  return {
    id: order.id,
    number: order.number,
    hotelId: order.hotelId,
    hotelName: order.hotel?.name,
    hotelNameAm: order.hotel?.nameAm || undefined,
    hotelNameOm: order.hotel?.nameOm || undefined,
    hotelLat: order.hotel?.lat || undefined,
    hotelLng: order.hotel?.lng || undefined,
    hotelAddress: order.hotel?.address || undefined,
    customerId: order.customerId,
    customerName: order.customer?.name || undefined,
    riderId: order.riderId ?? undefined,
    riderName: order.rider?.name || undefined,
    status,
    type: order.type as Order["type"],
    source: (order.source as Order["source"]) || "web",
    address: order.address,
    dropoffLat: order.dropoffLat || undefined,
    dropoffLng: order.dropoffLng || undefined,
    total: order.total,
    deliveryFee: order.deliveryFee || 0,
    riderPay: riderPay(order.total),
    nextStatus:
      hotelAdvanceTarget({
        customerId: order.customerId,
        riderId: order.riderId,
        status,
        type: order.type,
        paymentMethod: order.paymentMethod || "cash",
        paymentStatus: order.paymentStatus || "unpaid",
      }) ?? undefined,
    paymentMethod: (order.paymentMethod as Order["paymentMethod"]) || "cash",
    paymentStatus: (order.paymentStatus as Order["paymentStatus"]) || "unpaid",
    paymentRef: order.paymentRef || undefined,
    tableCode: order.tableCode || undefined,
    tableLabel: order.tableLabel || undefined,
    assignedByHotel: order.assignedByHotel || false,
    createdAt: order.createdAt.toISOString(),
    preparingAt: order.preparingAt?.toISOString(),
    readyAt: order.readyAt?.toISOString(),
    deliveringAt: order.deliveringAt?.toISOString(),
    completedAt: order.completedAt?.toISOString(),
    items: order.items.map((line) => ({
      menuItemId: line.menuItemId,
      name: line.name,
      nameAm: line.nameAm || undefined,
      nameOm: line.nameOm || undefined,
      quantity: line.quantity,
      price: line.price,
    })),
  };
}

export function promoDto(row: {
  id: string;
  hotelId?: string | null;
  menuItemId?: string | null;
  title: string;
  titleAm: string;
  titleOm: string;
  body: string;
  bodyAm: string;
  bodyOm: string;
  image: string;
  active: boolean;
  startsAt?: Date | string;
  endsAt?: Date | string;
  type?: string;
  eventLink?: string;
  linkLabel?: string;
  paymentStatus?: string;
  paidAmount?: number;
  creatorRole?: string;
  hotel?: { name: string; nameAm: string; nameOm: string; image?: string } | null;
  menuItem?: { id: string; name: string; image?: string | null } | null;
}): Promotion {
  const menuItemId = row.menuItemId || row.menuItem?.id || undefined;
  const promoType = (row.type || "restaurant") as Promotion["type"];
  
  // Compute href based on type
  let href: string;
  if (promoType === "event" && row.eventLink) {
    href = row.eventLink;
  } else if (menuItemId) {
    href = `/customer/items/${menuItemId}`;
  } else if (row.hotelId) {
    href = `/customer/restaurants/${row.hotelId}`;
  } else {
    href = "/";
  }

  return {
    id: row.id,
    hotelId: row.hotelId || undefined,
    hotelName: row.hotel?.name,
    hotelNameAm: row.hotel?.nameAm,
    hotelNameOm: row.hotel?.nameOm,
    menuItemId,
    menuItemName: row.menuItem?.name || undefined,
    title: row.title,
    titleAm: row.titleAm || undefined,
    titleOm: row.titleOm || undefined,
    body: row.body,
    bodyAm: row.bodyAm || undefined,
    bodyOm: row.bodyOm || undefined,
    image: row.image || row.menuItem?.image || row.hotel?.image || "",
    active: row.active,
    startsAt: row.startsAt ? new Date(row.startsAt).toISOString() : "",
    endsAt: row.endsAt ? new Date(row.endsAt).toISOString() : "",
    href,
    type: promoType,
    eventLink: row.eventLink || undefined,
    linkLabel: row.linkLabel || undefined,
    paymentStatus: (row.paymentStatus || "free") as Promotion["paymentStatus"],
    paidAmount: row.paidAmount ?? 0,
    creatorRole: row.creatorRole || "admin",
  };
}

export function roomDto(room: {
  id: string;
  hotelId: string;
  number: string;
  type: string;
  status: string;
  price: number;
  capacity: number;
  image?: string | null;
  bookings?: { checkIn: string; checkOut: string }[];
  bookedRanges?: { checkIn: string; checkOut: string }[];
}): Room {
  return {
    id: room.id,
    hotelId: room.hotelId,
    number: room.number,
    type: room.type,
    status: room.status as Room["status"],
    price: room.price,
    capacity: room.capacity,
    image: room.image || "",
    bookedRanges: room.bookedRanges ?? room.bookings ?? [],
  };
}

export function bookingDto(booking: {
  id: string;
  hotelId: string;
  roomId: string;
  customerId?: string | null;
  guestName: string;
  guestPhone: string;
  checkIn: string;
  checkOut: string;
  status: string;
  nights: number;
  total: number;
  paymentMethod?: string;
  paymentStatus?: string;
  room?: { number: string; type?: string; image?: string | null };
}): Booking {
  return {
    id: booking.id,
    hotelId: booking.hotelId,
    roomId: booking.roomId,
    customerId: booking.customerId ?? undefined,
    roomNumber: booking.room?.number,
    roomType: booking.room?.type,
    roomImage: booking.room?.image || "",
    guestName: booking.guestName,
    guestPhone: booking.guestPhone,
    checkIn: booking.checkIn,
    checkOut: booking.checkOut,
    status: booking.status as Booking["status"],
    nights: booking.nights,
    total: booking.total,
    paymentMethod: (booking.paymentMethod as Booking["paymentMethod"]) || "cash",
    paymentStatus: (booking.paymentStatus as Booking["paymentStatus"]) || "unpaid",
  };
}

export function cartDto(row: {
  quantity: number;
  item: {
    id: string;
    hotelId: string;
    name: string;
    nameAm: string;
    nameOm: string;
    price: number;
    image: string;
    category: string;
    description: string;
    descriptionAm: string;
    descriptionOm: string;
    _count?: { likes: number };
    hotel?: {
      name: string;
      nameAm: string;
      nameOm: string;
      acceptsDelivery?: boolean;
      acceptsPickup?: boolean;
      acceptsDineIn?: boolean;
      deliveryMode?: string;
    };
  };
}): CartLine {
  return {
    menuItemId: row.item.id,
    hotelId: row.item.hotelId,
    hotelName: row.item.hotel?.name,
    hotelNameAm: row.item.hotel?.nameAm,
    hotelNameOm: row.item.hotel?.nameOm,
    acceptsDelivery: row.item.hotel?.acceptsDelivery !== false,
    acceptsPickup: row.item.hotel?.acceptsPickup !== false,
    acceptsDineIn: row.item.hotel?.acceptsDineIn !== false,
    deliveryMode: (row.item.hotel?.deliveryMode as CartLine["deliveryMode"]) || "both",
    quantity: row.quantity,
    item: menuDto(row.item),
  };
}

export const hotelInclude = {
  reviews: { select: { id: true, rating: true, userId: true, comment: true } },
  menuItems: { select: { category: true, _count: { select: { likes: true } } } },
  _count: { select: { menuItems: true, rooms: true, orders: true } },
} as const;

export async function nextOrderNumber() {
  const last = await prisma.order.findFirst({ orderBy: { number: "desc" }, select: { number: true } });
  return (last?.number ?? 100) + 1;
}

export async function hotelIdFor(userId: string, hotelId: string | null) {
  if (hotelId) return hotelId;
  const owned = await prisma.hotel.findFirst({ where: { ownerId: userId }, select: { id: true } });
  return owned?.id ?? null;
}
