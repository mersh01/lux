# Lux — Delivery & Hotel Platform

Lux is a multi-role web system for food delivery and hotel operations in Ethiopia. **Customer, hotel owner/staff, delivery, and admin** share one design system and one **PostgreSQL** database (Supabase in production, or any Postgres locally). Screens do not use hardcoded catalogs: hotels, dishes, rooms, carts, bookings, and orders are created in the UI and stored in the database.

**Full product description:** [docs/SOFTWARE.md](docs/SOFTWARE.md) (roles, QR dine-in, payments, order flow, demo walkthrough).

---

## Requirements

- Node.js 20+
- npm 10+

## Setup

```bash
cd Lux
npm install
copy .env.example .env
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Use the language control in the header to switch **English**, **አማርኛ**, or **Afaan Oromoo**. Hotel and dish names come from the database (`name`, `nameAm`, `nameOm`).

| Script | Purpose |
|---|---|
| `npm run dev` | Development server (Turbopack) |
| `npm run build` | Generate Prisma client and production build |
| `npm start` | Serve the production build |
| `npm run db:push` | Apply `prisma/schema.prisma` to Postgres |
| `npm run db:seed` | Insert demo hotels, menus, rooms, users, and orders |
| `npm run db:studio` | Browse/edit database rows |
| `npm run bot:telegram` | Local Telegram bot long-polling (needs `TELEGRAM_BOT_TOKEN`) |

`.env` keys (see `.env.example`):

```
DATABASE_URL="postgresql://...pooler...:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://...db.PROJECT.supabase.co:5432/postgres?sslmode=require"
AUTH_SECRET="replace-with-a-long-random-string"
APP_URL="http://localhost:3000"
TELEGRAM_BOT_TOKEN=
TELEGRAM_WEBHOOK_SECRET=
```

Copy `.env.example` to `.env` and paste the two Supabase URLs. `DATABASE_URL` is the **transaction pooler** (port **6543**). `DIRECT_URL` is the **direct** connection (port **5432**).

---

## First run vs existing data

**Empty database:** the welcome page asks you to create the first **admin**. After that, use Admin → Users and Admin → Hotels to add owners and properties.

**Demo accounts** after `npm run db:seed` (passwords are reset to these values each seed):

| Role | Email | Password |
|---|---|---|
| Admin | `admin@lux.app` | `admin123` |
| Hotel owner (Teacher’s Lounge) | `dawit@hotel.et` | `owner123` |
| Hotel owner (Sew Sabi) | `saba@hotel.et` | `owner123` |
| Hotel owner (Central) | `yonas@hotel.et` | `owner123` |
| Hotel owner (Bole Garden Inn) | `selam@hotel.et` | `owner123` |
| Hotel staff | `helen@hotel.et` | `staff123` |
| Chef (Sew Sabi) | `chef@hotel.et` | `staff123` |
| In-house rider (Sew Sabi) | `house.rider@hotel.et` | `rider123` |
| Customer | `meron@lux.app` | `customer123` |
| Customer | `kidus@lux.app` | `customer123` |
| Delivery | `rider@lux.app` | `rider123` |

Table QR: `/q/sewsabi-table-1`.

These are database rows, not hardcoded accounts. Seed also adds sample orders `#101`–`#104`, rooms, a booking, likes, and a cart line. To wipe the demo data on Postgres, drop the public schema in the Supabase SQL editor (`DROP SCHEMA public CASCADE; CREATE SCHEMA public;`) then run `npx prisma db push` and `npm run db:seed` again.

---

## Roles

| Role | Who creates it | App | What they do |
|---|---|---|---|
| **Admin** | First-run setup, or another admin | `/admin` | Create users and hotels, see all orders |
| **Hotel owner** | Admin | `/hotel` | Menu, rooms, bookings, kitchen tickets, staff |
| **Hotel staff** | Admin or hotel owner | `/hotel` | Same operations desk, assigned to a hotel |
| **Customer** | Self-register | `/customer` | Browse, cart, checkout, rate hotels, book rooms |
| **Delivery** | Self-register or admin | `/delivery` | Claim ready orders, mark delivered, earnings |

Hotel owners and staff cannot self-register. Admin creates the owner, then creates the hotel and attaches that owner.

### Typical operating sequence

1. Admin creates a **hotel owner** (Users).
2. Admin creates a **hotel** and selects that owner (Hotels).
3. Owner signs in and adds **dishes** and **rooms**.
4. Customer registers, adds food to cart, sets a delivery address, checks out.
5. Owner marks the ticket **preparing → ready**.
6. Delivery worker accepts the job, then **mark delivered**.
7. After completion, the customer can **rate** the hotel (1–5). That rating is stored and shown on the hotel card.

---

## Apps and routes

### Customer (`/customer`)

- Home: dishes and hotels from the database
- Restaurant: menu filters, add to cart, like, book an available room
- Item details: add to cart
- Cart / checkout: cart rows are per-user in the database; checkout creates an `Order`
- Orders: status from kitchen/rider updates
- Profile: name, phone, delivery address

Phone: bottom navigation. PC: sidebar.

### Customer mobile (Flutter)

Native app in [`mobile/lux_customer`](mobile/lux_customer) — same API, JWT Bearer auth, Chapa checkout in the system browser. See that folder’s README for `flutter run` and `--dart-define=API_BASE=…`.

### Hotel (`/hotel`)

- Dashboard: tickets, revenue, occupancy
- Orders: advance status (`preparing` → `ready` → `delivering` → `completed`)
- Menu: create/delete dishes (name, Amharic name, price, category, photo URL or upload)
- Rooms: inventory, status, front-desk booking, check-in / check-out
- Staff: create `hotel_staff` users linked to this hotel

### Delivery (`/delivery`)

- Jobs: orders with status `ready` and no rider
- Active: claimed runs; mark delivered
- Earnings: 12% of order total, minimum ETB 35 (display only; not a payroll system)

### Admin (`/admin`)

- Overview counts from live tables
- Hotels: create/delete
- Users: create any role
- Orders: all tickets

---

## Design system

Tokens live in `src/app/globals.css` (`--lux-primary`, `--lux-bg`, radius, shadows). The same component names are reused; `data-theme` switches the palette:

| Theme | Role | Primary |
|---|---|---|
| `customer` | Customer | Orange (Delicious Wait) |
| `hotel` | Owner / staff | Teal |
| `delivery` | Rider | Green |
| `admin` | Admin | Indigo |

Reusable UI: `src/components/ui/` (`Button`, `Card`, `Fields`, badges, steppers) and `src/components/layout/AppShell.tsx`.

---

## Data model

Prisma schema: `prisma/schema.prisma`.

```
User ── owns ──► Hotel ──► MenuItem
                │         └── CartItem / OrderItem
                ├── Room ──► Booking
                ├── Order ──► OrderItem
                └── Review
```

| Table | Purpose |
|---|---|
| `User` | Accounts, hashed passwords, role, optional `hotelId` |
| `Hotel` | Property / kitchen, owner, address, packaging |
| `MenuItem` | Dish catalog for the customer app |
| `MenuLike` | Customer likes (toggle) |
| `CartItem` | Logged-in customer cart |
| `Order` / `OrderItem` | Checkout snapshot (name/price copied onto the line) |
| `Room` / `Booking` | Inventory and stays |
| `Review` | One rating per customer per hotel after a completed order |

Passwords are hashed with bcrypt. Sessions are httpOnly JWT cookies (`lux_session`, 14 days) signed with `AUTH_SECRET`.

Uploads go to `public/uploads/` (JPG, PNG, WEBP, GIF, max 5MB).

---

## HTTP API

All JSON routes except public hotel/menu reads require a session cookie after login. `Content-Type: application/json` unless uploading a file.

| Method | Path | Who | Action |
|---|---|---|---|
| GET/POST | `/api/setup` | none, once | First admin when the user table has no admin |
| POST | `/api/auth/register` | public | Customer or delivery account |
| POST | `/api/auth/login` | public | Sign in |
| POST | `/api/auth/logout` | session | Clear cookie |
| GET/PATCH | `/api/auth/me` | session | Current user, cart, badges; update profile |
| GET/POST | `/api/users` | admin; owner (staff only) | List / create users |
| PATCH/DELETE | `/api/users/:id` | admin | Update / delete |
| GET/POST | `/api/hotels` | public GET; admin POST | List / create |
| GET/PATCH/DELETE | `/api/hotels/:id` | public GET; owner/admin write | Hotel record |
| GET/POST | `/api/menu` | GET public; POST hotel/admin | List / create dishes |
| GET/PATCH/DELETE | `/api/menu/:id` | GET public; hotel/admin write | Dish |
| POST | `/api/menu/:id/like` | customer | Toggle like |
| GET/POST/DELETE | `/api/cart` | customer | Cart; POST adds qty; DELETE clears |
| PATCH | `/api/cart/quantity` | customer | Set line quantity (`0` removes) |
| GET/POST | `/api/orders` | by role | List / checkout |
| PATCH | `/api/orders/:id` | hotel, rider, admin | `{ status }` or `{ claim: true }` |
| GET/POST | `/api/rooms` | session | Inventory; `?hotelId=` for a property |
| PATCH/DELETE | `/api/rooms/:id` | hotel/admin | Status / delete |
| GET/POST | `/api/bookings` | hotel, customer | List / create stay |
| PATCH | `/api/bookings/:id` | hotel/admin | `confirmed` / `checked-in` / `checked-out` |
| POST | `/api/reviews` | customer | Rating after completed order |
| POST | `/api/upload` | session | `multipart/form-data` field `file` → `{ url }` |

Checkout rules: cart must not be empty; delivery requires an address (profile or checkout field). Only items from the first hotel in the cart are converted to one order; other hotels stay in the cart.

Order statuses: `preparing` → `ready` → `delivering` → `completed` (or `cancelled`). Riders may claim only `ready` unassigned delivery orders.

---

## Project layout

```
prisma/schema.prisma     Database schema
src/app/api/             Route handlers (database access)
src/app/customer/        Customer screens
src/app/hotel/           Hotel owner / staff
src/app/delivery/        Rider
src/app/admin/           Platform admin
src/components/          Shared UI
src/lib/prisma.ts        Prisma client
src/lib/auth.ts          JWT session (cookie + Bearer for mobile)
src/lib/store.tsx        Client session + fetch helper
src/app/globals.css      Design tokens
mobile/lux_customer/     Flutter customer app
```

---

## Deploy (Vercel + Supabase)

Step-by-step guide: **[docs/DEPLOY.md](docs/DEPLOY.md)**.

Short version:

1. Create a [Supabase](https://supabase.com/dashboard) project and copy the **transaction pooler** (`6543`) and **session/direct** (`5432`) URLs into `.env` as `DATABASE_URL` and `DIRECT_URL`.
2. `npx prisma db push` then optionally `npm run db:seed`.
3. Import [github.com/mersh01/lux](https://github.com/mersh01/lux) in [Vercel](https://vercel.com/new). Set the same DB URLs, `AUTH_SECRET`, and `APP_URL` (`https://….vercel.app`).
4. Add Chapa / Telegram secrets when you need payments or the bot. Webhook: `https://YOUR_DOMAIN/api/payments/webhook`.

The login error `Can't reach database server at localhost:5440` means local Postgres/Docker is down — point `.env` at Supabase (or start Docker) instead.

---

## Telegram ordering bot

Customers can order in Telegram: share phone → pick restaurant → add dishes → delivery or pickup → cash order goes to the kitchen like a call-center ticket.

1. Create a bot with [@BotFather](https://t.me/BotFather) and copy the token into `.env` as `TELEGRAM_BOT_TOKEN`.
2. Set a random `TELEGRAM_WEBHOOK_SECRET` (used to verify webhooks and to authorize setup).
3. Apply the session table: `npx prisma db push`
4. **Local:** run `npm run dev` and in another terminal `npm run bot:telegram`, then open your bot in Telegram and send `/start`.
5. **Production:** after deploy,
   `GET https://YOUR_DOMAIN/api/bot/telegram?action=set&key=YOUR_WEBHOOK_SECRET&url=https://YOUR_DOMAIN`

Commands in chat: `/start`, `/restaurants`, `/cart`, `/checkout`, `/pay`, `/status`, `/cancel`.

Checkout uses **Chapa** (same as the web app): the bot asks for email if needed, creates a pending order, and sends a Pay with Chapa button. The kitchen only sees the ticket after payment succeeds. For local webhooks from Chapa, expose HTTPS (e.g. ngrok) as `APP_URL`; the browser return URL can still verify payment on localhost.

---

## What is not included yet

- Automatic digital refunds
- Rider wallet / payroll (earnings are an on-screen estimate)
- SMS or email notifications
- Continuous live GPS tracking of the rider
Payments (Chapa), maps, QR dine-in, staff jobs, Telegram ordering, Flutter customer app, and city scoping are already in the product. See [docs/SOFTWARE.md](docs/SOFTWARE.md).
