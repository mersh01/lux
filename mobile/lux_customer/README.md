# Lux Customer (Flutter)

Mobile app for Lux customers — browse restaurants, cart, Chapa checkout, and order tracking against the same Next.js API as the website.

## Prerequisites

- Flutter 3.44+ (`flutter doctor`)
- Lux API running (`npm run dev` on port 3000)
- Postgres + seed data

## Run

```bash
cd mobile/lux_customer

# Android emulator (talks to host via 10.0.2.2)
flutter run

# iOS simulator / desktop
flutter run -d chrome
# or
flutter run -d windows

# Physical device or custom host
flutter run --dart-define=API_BASE=http://192.168.1.10:3000
# production
flutter run --dart-define=API_BASE=https://your-lux-domain.com
```

## Auth

Login / register return a JWT in `token`. The app stores it and sends `Authorization: Bearer <token>` on API calls (web still uses the httpOnly cookie).

## Features

- Home: restaurants in city range
- Restaurant menu → add to cart
- Cart quantity + checkout (delivery / pickup / dine-in)
- Chapa payment opens in the system browser
- Orders list + profile edit

## Notes

- Android cleartext HTTP is enabled for local `http://` API bases.
- After paying in the browser, pull-to-refresh **Orders** to see status updates.
- Same accounts as web / Telegram signup.
