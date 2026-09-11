export type Role =
  | "customer"
  | "hotel_owner"
  | "hotel_staff"
  | "delivery"
  | "admin";

export const ALL_ROLES: Role[] = ["customer", "hotel_owner", "hotel_staff", "delivery", "admin"];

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
  canSwitch?: boolean;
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
  hotelId: string;
  hotelName?: string;
  hotelNameAm?: string;
  hotelNameOm?: string;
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
  hotelName?: string;
  hotelNameAm?: string;
  hotelNameOm?: string;
  description: string;
  descriptionAm?: string;
  descriptionOm?: string;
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
  address: string;
  createdAt: string;
  preparingAt?: string;
  readyAt?: string;
  deliveringAt?: string;
  completedAt?: string;
  total: number;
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
}

export interface DiningTable {
  id: string;
  hotelId: string;
  label: string;
  token: string;
  active: boolean;
  qrPath: string;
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
  if (role === "delivery") return "/delivery";
  if (role === "hotel_owner" || role === "hotel_staff") return "/hotel";
  return "/customer";
}
