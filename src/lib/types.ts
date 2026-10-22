export type Role =
  | "customer"
  | "hotel_owner"
  | "hotel_staff"
  | "delivery"
  | "admin"
  | "operator";

export const ALL_ROLES: Role[] = ["customer", "hotel_owner", "hotel_staff", "delivery", "admin", "operator"];

export type ThemeName = "customer" | "hotel" | "delivery" | "admin";

export type OrderStatus =
  | "pending"
  | "preparing"
  | "ready"
  | "delivering"
  | "completed"
  | "cancelled";

export type PaymentMethod = "cash" | "telebirr" | "cbe" | "chapa";
export type PaymentStatus = "unpaid" | "pending" | "paid" | "failed" | "refunded";

export type OrderType = "delivery" | "pickup" | "dine-in";

export type RoomStatus = "available" | "occupied" | "cleaning" | "maintenance";

export type BookingStatus = "confirmed" | "checked-in" | "checked-out";

export type MenuCategory = "Beverages" | "Fasting" | "Regular";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone: string;
  address: string;
  hotelId?: string;
  staffRole?: string;
  permissions?: string;
  lat?: number;
  lng?: number;
}

export type Locale = "en" | "am" | "om";

export interface Hotel {
  id: string;
  name: string;
  nameAm?: string;
  nameOm?: string;
  description: string;
  descriptionAm?: string;
  descriptionOm?: string;
  image: string;
  address: string;
  lat?: number;
  lng?: number;
  packaging: string;
  ownerId: string;
  kind: "restaurant" | "hotel" | "both";
  comingSoon?: boolean;
  deliveryMode?: "platform" | "inhouse" | "both";
  acceptsDelivery?: boolean;
  acceptsPickup?: boolean;
  acceptsDineIn?: boolean;
  rating: number;
  reviews: number;
  myRating?: number;
  myComment?: string;
  myImages?: string[];
  gallery?: string[];
  orderCount?: number;
  likeCount?: number;
  popularity?: number;
  categories: string[];
  menuCount?: number;
  roomCount?: number;
  enabledFeatures?: string[];
  /** web | app | qr | bot */
  orderChannels?: string[];
  assignmentMode?: "self_claim" | "manual_assign" | "both";
}

export interface HotelReview {
  id: string;
  hotelId: string;
  hotelName?: string;
  hotelNameAm?: string;
  hotelNameOm?: string;
  hotelImage?: string;
  userName: string;
  rating: number;
  comment: string;
  images: string[];
  createdAt: string;
  mine?: boolean;
}

export interface ReviewPhoto {
  src: string;
  reviewId: string;
  userName: string;
  createdAt: string;
  comment: string;
  rating: number;
}

export interface ReviewHub {
  reviews: HotelReview[];
  total: number;
  summary: {
    rating: number;
    count: number;
    buckets: Record<1 | 2 | 3 | 4 | 5, number>;
    photoCount: number;
  };
  gallery: ReviewPhoto[];
  canReview: boolean;
  canEdit: boolean;
  needOrder: boolean;
  mine: HotelReview | null;
}

export interface Promotion {
  id: string;
  hotelId?: string;
  hotelName?: string;
  hotelNameAm?: string;
  hotelNameOm?: string;
  menuItemId?: string;
  menuItemName?: string;
  title: string;
  titleAm?: string;
  titleOm?: string;
  body: string;
  bodyAm?: string;
  bodyOm?: string;
  image: string;
  active: boolean;
  startsAt: string;
  endsAt: string;
  href: string;
  /** Promotion type */
  type: "restaurant" | "event" | "menu";
  /** External URL for event promotions */
  eventLink?: string;
  /** Button label for events */
  linkLabel?: string;
  /** Payment status for owner-created promos */
  paymentStatus?: "free" | "pending" | "paid" | "failed";
  /** Amount paid */
  paidAmount?: number;
  /** Who created */
  creatorRole?: string;
}

export interface MenuItem {
  id: string;
  hotelId: string;
  name: string;
  nameAm?: string;
  nameOm?: string;
  price: number;
  image: string;
  category: MenuCategory;
  likes: number;
  liked?: boolean;
  /** Customer may like only after ordering this dish. */
  canLike?: boolean;
  hotelName?: string;
  hotelNameAm?: string;
  hotelNameOm?: string;
  description: string;
  descriptionAm?: string;
  descriptionOm?: string;
  avgRating?: number;
  ratingCount?: number;
}

export interface CartLine {
  menuItemId: string;
  hotelId: string;
  hotelName?: string;
  hotelNameAm?: string;
  hotelNameOm?: string;
  quantity: number;
  acceptsDelivery?: boolean;
  acceptsPickup?: boolean;
  acceptsDineIn?: boolean;
  deliveryMode?: "platform" | "inhouse" | "both";
  item?: MenuItem;
}

export interface OrderLine {
  menuItemId: string;
  name: string;
  nameAm?: string;
  nameOm?: string;
  quantity: number;
  price: number;
}

export interface Order {
  id: string;
  number: number;
  hotelId: string;
  hotelName?: string;
  hotelNameAm?: string;
  hotelNameOm?: string;
  customerId: string;
  customerName?: string;
  items: OrderLine[];
  status: OrderStatus;
  type: OrderType;
  /** web | app | qr | bot */
  source?: "web" | "app" | "qr" | "bot";
  address: string;
  createdAt: string;
  preparingAt?: string;
  readyAt?: string;
  deliveringAt?: string;
  completedAt?: string;
  total: number;
  /** Lux platform delivery surcharge (0 for in-house-only hotels). */
  deliveryFee?: number;
  riderPay?: number;
  nextStatus?: OrderStatus;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  paymentRef?: string;
  tableCode?: string;
  tableLabel?: string;
  riderId?: string;
  riderName?: string;
  dropoffLat?: number;
  dropoffLng?: number;
  hotelLat?: number;
  hotelLng?: number;
  hotelAddress?: string;
  assignedByHotel?: boolean;
}

export interface DiningTable {
  id: string;
  hotelId: string;
  label: string;
  token: string;
  active: boolean;
  /** Relative path e.g. /q/token */
  qrPath: string;
  /** Absolute public URL for printing (uses APP_URL, not the current preview host). */
  qrUrl?: string;
}

export interface Room {
  id: string;
  hotelId: string;
  number: string;
  type: string;
  status: RoomStatus;
  price: number;
  capacity: number;
  image?: string;
  bookedRanges?: { checkIn: string; checkOut: string }[];
}

export interface Booking {
  id: string;
  hotelId: string;
  roomId: string;
  roomNumber?: string;
  roomType?: string;
  roomImage?: string;
  guestName: string;
  guestPhone: string;
  checkIn: string;
  checkOut: string;
  status: BookingStatus;
  nights: number;
  total: number;
  customerId?: string;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
}

export interface AppNotification {
  id: string;
  key: string;
  params: Record<string, string | number>;
  href: string;
  kind: string;
  read: boolean;
  createdAt: string;
}

export function homePath(role: Role) {
  if (role === "admin") return "/admin";
  if (role === "operator") return "/admin/call-center";
  if (role === "delivery") return "/delivery";
  if (role === "hotel_owner" || role === "hotel_staff") return "/hotel";
  return "/customer";
}

// ─── Inventory Types ────────────────────────────────────────────────────────

export interface InventoryItem {
  id: string;
  hotelId: string;
  categoryId: string | null;
  categoryName?: string;
  categoryNameAm?: string;
  categoryNameOm?: string;
  name: string;
  nameAm: string;
  nameOm: string;
  unit: string;
  quantity: number;
  minStock: number;
  costPerUnit: number;
  lastRestocked: string | null;
  isLowStock: boolean;
  createdAt: string;
}

export interface InventoryCategory {
  id: string;
  hotelId: string;
  name: string;
  nameAm: string;
  nameOm: string;
}

export interface InventoryLog {
  id: string;
  itemId: string;
  change: number;
  reason: string;
  note: string;
  actorId: string;
  createdAt: string;
}

// ─── Granular Rating Types ──────────────────────────────────────────────────

export interface MenuItemRatingData {
  id: string;
  menuItemId: string;
  userId: string;
  userName?: string;
  orderId: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface RiderRatingData {
  id: string;
  riderId: string;
  userId: string;
  userName?: string;
  orderId: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface OrderRatingSummary {
  itemRatings: MenuItemRatingData[];
  riderRating: RiderRatingData | null;
  hotelRating: { rating: number; comment: string } | null;
  canRate: boolean;
}

// ─── Call Order Types ───────────────────────────────────────────────────────

export type CallOrderStatus = "draft" | "submitted" | "cancelled";

export interface CallOrder {
  id: string;
  callerPhone: string;
  callerName: string;
  operatorId: string;
  operatorName?: string;
  orderId: string | null;
  status: CallOrderStatus;
  notes: string;
  deliveryAddress: string;
  deliveryLat: number;
  deliveryLng: number;
  createdAt: string;
  updatedAt: string;
  orderNumber?: number;
  orderStatus?: string;
}
