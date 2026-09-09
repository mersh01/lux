# Lux — Software Description

**Lux** is a multi-role web platform for restaurants and hotels in Ethiopia. Customers order food (delivery, takeaway, or dine-in), book rooms, and pay in cash or through Ethiopian digital methods. Hotel teams cook, serve, and manage tables. Riders pick up ready delivery jobs. Platform admins run users, properties, and business rules.

This document describes what the software does, who uses it, and how the main flows work. For install commands, see the [README](../README.md).

---

## 1. Purpose

Lux replaces a mix of paper tickets, phone orders, and separate hotel/restaurant tools with one system:

- A **customer app** to discover nearby kitchens, order, and book stays.
- A **hotel operations desk** for menu, kitchen, rooms, staff jobs, and table QR codes.
- A **rider app** for claiming and completing deliveries.
- An **admin console** for the platform (users, hotels, orders, tunable rules).

All catalogs, carts, orders, bookings, and staff live in the database. Screens do not use hardcoded menus.

The interface is in **English**, **Amharic (አማርኛ)**, and **Afaan Oromoo**. Hotel and dish names are stored in all three languages.

---

## 2. Who uses it

| Role | How they get an account | Home after login | Job |
|---|---|---|---|
| **Customer** | Self-register | `/customer` | Browse, cart, checkout, track orders, book rooms, rate hotels |
| **Hotel owner** | Created by admin | `/hotel` | Full property: menu, rooms, kitchen, staff, tables, delivery mode |
| **Hotel staff** | Created by owner or admin | `/hotel` | Work assigned to one hotel; access depends on job (chef, waiter, …) |
| **Delivery (platform)** | Admin (or public signup if enabled) | `/delivery` | Claim ready jobs from hotels that use the platform fleet |
| **Delivery (in-house)** | Created as hotel rider | `/delivery` | Only that hotel’s jobs when the hotel uses in-house (or both) |
| **Admin** | First-run setup, or another admin | `/admin` | Users, hotels, all orders, platform settings |

`lux@lux.app` is a demo “all roles” account. Role switching is allowed only when `ALLOW_ROLE_SWITCH=1` (local demo). Leave that off in production.

### Staff jobs (inside a hotel)

Hotel staff have a `staffRole` in addition to `hotel_staff`:

| Job | Typical work |
|---|---|
| **Manager** | Team, tables, delivery flags, same as owner on that hotel |
| **Chef** | Kitchen: mark food ready |
| **Waiter / cashier** | Serve / complete pickup and dine-in tickets |
| **Rider** | In-house delivery account (`role` = delivery, linked to the hotel) |
| **General** | Broad operations (menu, rooms, kitchen) |

Owners and admins can do all hotel actions.

---

## 3. Customer experience

### Discover

- Home lists restaurants and hotels **in the customer’s city** (from profile coordinates or address).
- Cities include Addis Ababa, Adama, Hawassa, Bahir Dar, Dire Dawa, Mekelle, Gondar, and Jimma. Admin can change the city radius (default 40 km).
- Properties marked **coming soon** cannot be ordered from or booked.
- Customers can like dishes, open item pages, and sort by popularity, rating, or distance.

### Order types

At checkout the customer picks what the hotel accepts:

| Type | Address | After kitchen |
|---|---|---|
| **Delivery** | Required | Rider claims when status is `ready` |
| **Takeaway / pickup** | Not required | Hotel marks `ready` → `completed` when the guest collects |
| **Dine-in** | Not required | Same as pickup; table name stored on the order |

Dine-in from a **table QR** (`/q/{token}`) logs the guest in if needed, opens that restaurant, and pre-selects the table at checkout. City checks are skipped for a valid table token.

Carts can hold items from more than one restaurant. Checkout **splits** into one order per hotel. Digital pay can share one payment reference across that split.

### Payments

| Method | Kitchen | When it is paid |
|---|---|---|
| **Cash** | Starts immediately (`preparing`, `unpaid`) | Marked paid when the order is completed (rider or hotel) |
| **Telebirr / CBE Birr / Chapa (card)** | Waits (`pending_payment`) until Chapa confirms | Kitchen and riders stay blocked until `paid` |

In production, digital checkout needs `CHAPA_SECRET_KEY`. Locally, without Chapa, the app can simulate “Pay now”. The client cannot force `paid: true`.

### Rooms

If a property has rooms, the customer can book available dates. Overlaps are rejected. A room becomes **occupied** only at check-in.

After a **completed** food order, the customer can leave **one rating** (1–5) per hotel.

---

## 4. Hotel operations

Dashboard: open tickets, revenue, occupancy.

| Screen | Who | What |
|---|---|---|
| **Orders** | Kitchen / service | Advance tickets. Chefs: `preparing` → `ready`. Waiters: complete pickup and dine-in. Hotel cannot jump a delivery order to `delivering` (that is the rider). |
| **Menu** | Manager / general / owner | Dishes with EN/AM/OM names, price, category, photo |
| **Rooms** | Manager / general / owner | Inventory, bookings, check-in / check-out |
| **Staff** | Manager / owner | Create staff and assign a job |
| **Tables** | Manager / owner | Dining tables, QR URLs, delivery mode, accept delivery / pickup / dine-in |

### Delivery fleet per hotel

| Mode | Who can claim |
|---|---|
| **Platform** | Riders with no hotel assignment |
| **In-house** | Only that hotel’s rider accounts |
| **Both** | Platform riders or that hotel’s riders |

---

## 5. Delivery experience

- **Jobs:** `ready` delivery orders with no rider, in range, same city, and allowed by the hotel’s fleet mode. Claim range default is 15 km (admin tunable).
- Claim uses a safe update: only one rider wins if two tap at once.
- **Active:** navigate the run (map / OSRM route when signed in), then mark delivered.
- **Earnings:** estimate = max(minimum ETB, percent of order total). Defaults: 12% and ETB 35. Display only — not a wallet or payroll.

---

## 6. Admin

- Counts, all hotels, all users, all orders.
- **Settings:** claim range, city radius, rider pay minimum, rider pay percent.
- Create hotel owners, then hotels attached to those owners. Owners cannot self-register.
- Public rider signup is off unless `ALLOW_PUBLIC_RIDER_SIGNUP=1`.

---

## 7. Order lifecycle

```
Digital unpaid:   pending_payment ──(Chapa paid)──► preparing
Cash:             preparing (unpaid)

Kitchen:          preparing ──► ready

Delivery:         ready ──(rider claim)──► delivering ──► completed (+ paid if cash)
Pickup / dine-in: ready ──(waiter / cashier)──► completed (+ paid if cash)
```

Any side can cancel when the rules allow. Digital orders stay out of the kitchen until payment succeeds.

---

## 8. Technology

| Layer | Choice |
|---|---|
| App | Next.js (App Router) + React + TypeScript + Tailwind |
| API | Next.js route handlers under `src/app/api/` |
| Database | Prisma + **PostgreSQL** (Supabase in production) |
| Auth | bcrypt passwords; httpOnly JWT cookie `lux_session` (14 days), signed with `AUTH_SECRET` |
| Payments | [Chapa](https://chapa.co) (Telebirr, CBE Birr, card) + cash |
| Maps | Leaflet + OSRM (session required for route API) |
| Uploads | `public/uploads/` — hotel/admin only, magic-byte check, JPG/PNG/WEBP/GIF, 5 MB |

**Security notes built into the product**

- Customers only see their own bookings; hotel staff are scoped to their assigned hotel.
- Login/register rate limits (in memory).
- Passwords at least 8 characters. Register creates **customers** only (unless rider signup is enabled).
- Role switch is demo-only.
- Production cookies are `Secure`. `AUTH_SECRET` is required in production.
- Security headers via middleware.

---

## 9. Data (simplified)

```
User ── owns ──► Hotel ──► MenuItem, Room, DiningTable, Promotion
                │
                ├── Order ──► OrderItem   (payment, table, rider)
                └── Booking               (guest stay)

Setting           platform numbers (claim range, rider pay, …)
Review            one rating per customer per hotel
Notification      in-app alerts
CartItem / Like   customer session data
```

Users have `role` plus optional `staffRole` and `hotelId`.

---

## 10. Demo data (after seed)

Open [http://localhost:3000](http://localhost:3000). Seed **resets these passwords**.

| Who | Email | Password |
|---|---|---|
| All roles (demo switcher) | `lux@lux.app` | `lux123` |
| Admin | `admin@lux.app` | `admin123` |
| Owner — Teacher’s Lounge | `dawit@hotel.et` | `owner123` |
| Owner — Sew Sabi | `saba@hotel.et` | `owner123` |
| Owner — Central | `yonas@hotel.et` | `owner123` |
| Owner — Bole Garden Inn | `selam@hotel.et` | `owner123` |
| Staff — Teacher’s Lounge | `helen@hotel.et` | `staff123` |
| Chef — Sew Sabi | `chef@hotel.et` | `staff123` |
| In-house rider — Sew Sabi | `house.rider@hotel.et` | `rider123` |
| Customers | `meron@lux.app`, `kidus@lux.app` | `customer123` |
| Platform riders | `rider@lux.app`, `abdi@lux.app` | `rider123` |

**Table QR (Sew Sabi):** `/q/sewsabi-table-1` and `/q/sewsabi-table-2`.

Demo properties sit in Addis Ababa (Bole, Kazanchis, Piassa). Teacher’s Lounge and Bole Garden Inn also have rooms.

---

## 11. Typical walkthrough

1. Admin creates an owner, then a hotel owned by that person.
2. Owner adds dishes (and rooms if it is a stay property), staff jobs, and table QR codes.
3. Customer registers, adds food, chooses delivery / pickup / dine-in, and pays cash or Chapa.
4. Chef marks the ticket ready.
5. Delivery: a matching rider claims and completes. Pickup / dine-in: waiter completes at the counter or table.
6. Customer rates the hotel after a completed food order.

---

## 12. What is out of scope today

- **Automatic digital refunds** after cancel.
- **Rider wallet / real payroll** — earnings are an on-screen estimate.
- **SMS / email** — in-app notifications only.
- **Live GPS tracking of the rider** — maps and ETA exist; continuous tracking does not.
- Rate limits reset if the server process restarts (they are in memory).

For Ethiopia go-live: set a strong `AUTH_SECRET`, set `APP_URL`, configure Chapa keys, keep `ALLOW_ROLE_SWITCH` and public rider signup off, and use HTTPS.

---

## 13. Project map

```
prisma/schema.prisma     Data model
prisma/seed.ts           Demo users, hotels, menus, tables
src/app/customer/        Customer screens
src/app/hotel/           Hotel desk
src/app/delivery/        Rider
src/app/admin/           Platform admin
src/app/q/[token]/       Table QR landing
src/app/api/             HTTP API
src/lib/auth.ts          Sessions
src/lib/payment.ts       Cash / Chapa
src/lib/fulfillment.ts   Delivery vs pickup vs dine-in
src/lib/staff.ts         Staff jobs
src/lib/settings.ts      Admin-tunable numbers
src/lib/geo.ts           Cities and distances
```
