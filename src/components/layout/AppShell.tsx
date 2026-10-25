"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  ArrowLeft,
  Bike,
  Bookmark,
  ClipboardList,
  Heart,
  Home,
  Hotel,
  LayoutDashboard,
  Megaphone,
  Moon,
  MoreHorizontal,
  Settings,
  ShoppingCart,
  Star,
  Sun,
  Trash2,
  Users,
  Utensils,
  UtensilsCrossed,
  Wallet,
  ChefHat,
  Package,
  Phone,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import { QrSignInLink } from "@/components/customer/QrSignInLink";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Primitives";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { badgeLabel } from "@/lib/format";
import { useApp, useQuery } from "@/lib/store";
import type { MsgKey } from "@/lib/i18n";
import type { Role, User } from "@/lib/types";
import { pathRequiresFeature, type Feature } from "@/lib/features";
import { canSeeHotelNav } from "@/lib/staff";
import { homePath } from "@/lib/types";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: string;
  mobile?: boolean;
};

type PlatformNavFlags = {
  enableRestaurants?: boolean;
  enableHotels?: boolean;
};

function navFor(
  role: Role,
  cartCount: number,
  activeOrders: number,
  t: (key: MsgKey) => string,
  user?: User | null,
  platform?: PlatformNavFlags | null,
  hotelFeatures?: Feature[] | null,
): NavItem[] {
  if (role === "customer") {
    const items: NavItem[] = [
      { href: "/customer", label: t("nav.home"), icon: Home, mobile: true },
      { href: "/customer/reviews", label: t("nav.reviews"), icon: Star, mobile: true },
      { href: "/customer/orders", label: t("nav.orders"), icon: ClipboardList, badge: badgeLabel(activeOrders), mobile: true },
      { href: "/customer/favorites", label: t("nav.favorites"), icon: Heart, mobile: true },
    ];
    if (platform?.enableHotels !== false) {
      items.push({ href: "/customer/bookings", label: t("nav.bookings"), icon: Bookmark, mobile: true });
    }
    items.push({ href: "/customer/cart", label: t("nav.cart"), icon: ShoppingCart, badge: badgeLabel(cartCount) });
    return items;
  }
  if (role === "hotel_owner" || role === "hotel_staff") {
    const items: NavItem[] = [
      { href: "/hotel", label: t("nav.dashboard"), icon: LayoutDashboard, mobile: true },
      { href: "/hotel/orders", label: t("nav.orders"), icon: ClipboardList, badge: badgeLabel(activeOrders), mobile: true },
      { href: "/hotel/menu", label: t("nav.menu"), icon: Utensils, mobile: true },
      { href: "/hotel/reviews", label: t("nav.reviews"), icon: Star, mobile: true },
      { href: "/hotel/orders?view=kitchen", label: t("nav.kitchen"), icon: UtensilsCrossed },
      { href: "/hotel/kitchen", label: "KDS", icon: ChefHat },
      { href: "/hotel/waiter", label: t("nav.waiter" as MsgKey) || "Waiter", icon: Users },
      { href: "/hotel/rooms", label: t("nav.rooms"), icon: Hotel },
      { href: "/hotel/tables", label: t("nav.tables"), icon: ClipboardList },
      { href: "/hotel/inventory", label: t("nav.inventory" as MsgKey) || "Inventory", icon: Package },
      { href: "/hotel/staff", label: t("nav.staff"), icon: Users },
    ];
    if (role === "hotel_owner") {
      items.push({ href: "/hotel/promotions", label: t("nav.promos"), icon: Megaphone });
      items.push({ href: "/hotel/settings", label: t("nav.settings"), icon: Settings });
    }
    return items.filter((item) => {
      if (!canSeeHotelNav({ role, staffRole: user?.staffRole, permissions: user?.permissions }, item.href)) {
        return false;
      }
      if (!hotelFeatures) return true;
      const needed = pathRequiresFeature(item.href);
      return !needed || hotelFeatures.includes(needed);
    });
  }
  if (role === "delivery") {
    return [
      { href: "/delivery", label: t("nav.jobs"), icon: Bike, mobile: true },
      { href: "/delivery/active", label: t("nav.active"), icon: ClipboardList, mobile: true },
      { href: "/delivery/earnings", label: t("nav.pay"), icon: Wallet, mobile: true },
    ];
  }
  return [
    { href: "/admin", label: t("nav.overview"), icon: LayoutDashboard, mobile: true },
    { href: "/admin/hotels", label: t("nav.hotels"), icon: Hotel, mobile: true },
    { href: "/admin/orders", label: t("nav.orders"), icon: ClipboardList, mobile: true },
    { href: "/admin/users", label: t("nav.users"), icon: Users, mobile: true },
    { href: "/admin/promos", label: t("nav.promos"), icon: Megaphone, mobile: true },
    { href: "/admin/reviews", label: t("nav.reviews"), icon: Star },
    { href: "/admin/call-center", label: "Call Center", icon: Phone },
    { href: "/admin/settings", label: t("nav.settings"), icon: Settings },
  ];
}

function isActive(pathname: string, href: string, search: string) {
  const [path, query] = href.split("?");
  if (query) {
    return pathname === path && search.includes(query);
  }
  if (path === "/hotel/orders" && !query && search.includes("view=kitchen")) return false;
  if (path === "/customer" || path === "/hotel" || path === "/delivery" || path === "/admin") {
    return pathname === path && !search.includes("view=");
  }
  return pathname === path || pathname.startsWith(`${path}/`);
}

function ThemeToggle() {
  const { dark, toggleDark, t } = useApp();
  return (
    <button
      type="button"
      onClick={toggleDark}
      className="grid h-9 w-9 place-items-center rounded-full text-current/80 transition-colors hover:bg-white/10"
      aria-label={t("ui.theme")}
    >
      {dark ? <Sun size={18} strokeWidth={1.75} /> : <Moon size={18} strokeWidth={1.75} />}
    </button>
  );
}

function MobileMoreSheet({
  items,
  pathname,
  search,
}: {
  items: NavItem[];
  pathname: string;
  search: string;
}) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  const extraActive = items.some((item) => isActive(pathname, item.href, search));

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`relative flex min-w-0 flex-col items-center gap-1 px-0.5 py-2 text-[11px] font-medium ${
          extraActive ? "text-primary" : "text-muted"
        }`}
      >
        <MoreHorizontal size={22} strokeWidth={1.75} />
        <span className="w-full truncate text-center">{t("nav.more")}</span>
      </button>
      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label={t("nav.more")}>
          <button type="button" className="absolute inset-0 bg-header/40" aria-label={t("ui.close")} onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 rounded-t-lg border-t border-line bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-card">
            <p className="mb-3 text-sm font-semibold">{t("nav.more")}</p>
            <div className="grid gap-1">
              {items.map((item) => {
                const Icon = item.icon;
                const active = isActive(pathname, item.href, search);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-3 rounded-md px-3 py-3 text-sm font-medium ${
                      active ? "bg-primary-soft text-primary" : "text-ink hover:bg-surface-muted"
                    }`}
                  >
                    <Icon size={18} strokeWidth={1.75} />
                    <span className="flex-1">{item.label}</span>
                    {item.badge ? (
                      <span className="rounded-pill bg-primary px-1.5 text-[10px] font-bold text-primary-ink">
                        {item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function splitMobileNav(items: NavItem[]) {
  const extras = items.filter(
    (item) => !item.mobile && item.href !== "/customer/cart" && !item.href.endsWith("/profile"),
  );
  const primaries = items.filter((item) => item.mobile);
  if (extras.length === 0 && primaries.length <= 5) {
    return { mobileItems: primaries, moreItems: [] as NavItem[] };
  }
  return {
    mobileItems: primaries.slice(0, 4),
    moreItems: [...primaries.slice(4), ...extras],
  };
}

function profileHref(role?: Role) {
  if (role === "delivery") return "/delivery/profile";
  if (role === "customer") return "/customer/profile";
  if (role === "hotel_owner" || role === "hotel_staff") return "/hotel/profile";
  if (role === "admin") return "/admin/profile";
  return "/";
}

function guestBrowseNav(t: (key: MsgKey) => string): NavItem[] {
  // Only reviews is public without an account (direct URL / deep link).
  return [{ href: "/customer/reviews", label: t("nav.reviews"), icon: Star, mobile: true }];
}

function loginHref(path?: string | null) {
  if (path && path.startsWith("/") && !path.startsWith("//")) {
    return `/?next=${encodeURIComponent(path)}`;
  }
  return "/";
}

function ProfileAvatar() {
  const { user, t } = useApp();
  const pathname = usePathname();
  if (!user) {
    return (
      <Link
        href={loginHref(pathname)}
        aria-label={t("auth.signIn")}
        className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-header-ink hover:bg-white/15"
      >
        {t("auth.signIn")}
      </Link>
    );
  }
  return (
    <Link
      href={profileHref(user.role)}
      aria-label={t("nav.profile")}
      className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10"
    >
      <Avatar name={user.name} className="bg-white/10 text-header-ink" />
    </Link>
  );
}

export function AppHeader({
  title,
  subtitle,
  backHref,
  brand,
  onClear,
  signInHref,
}: {
  title: string;
  subtitle?: string;
  backHref?: string;
  brand?: boolean;
  onClear?: () => void;
  signInHref?: string;
}) {
  const { user, t } = useApp();
  return (
    <header className="border-b border-white/10 bg-header text-header-ink">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3.5 lg:px-6">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {backHref ? (
            <Link href={backHref} aria-label={t("ui.back")} className="grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-white/10">
              <ArrowLeft size={20} strokeWidth={1.75} />
            </Link>
          ) : (
            <Logo href={signInHref || (user ? homePath(user.role) : "/")} light compact />
          )}
          <div className="min-w-0">
            {brand ? (
              <p className="truncate text-xs text-header-ink/70">{subtitle || title}</p>
            ) : (
              <>
                <h1 className="truncate text-base font-semibold tracking-tight">{title}</h1>
                {subtitle ? <p className="hidden truncate text-xs text-header-ink/65 sm:block">{subtitle}</p> : null}
              </>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <LanguageSwitcher compact />
          <ThemeToggle />
          {onClear ? (
            <button type="button" onClick={onClear} aria-label={t("ui.clear")} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10">
              <Trash2 size={18} strokeWidth={1.75} />
            </button>
          ) : user && !signInHref ? (
            <NotificationBell />
          ) : null}
          {signInHref ? (
            <QrSignInLink
              href={signInHref}
              className="grid h-9 w-9 place-items-center rounded-full bg-white/10 text-header-ink hover:bg-white/15"
            >
              {t("auth.signIn")}
            </QrSignInLink>
          ) : (
            <ProfileAvatar />
          )}
        </div>
      </div>
    </header>
  );
}

export function AppShell({
  children,
  header,
  hideNav = false,
}: {
  children: ReactNode;
  header?: ReactNode;
  hideNav?: boolean;
}) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-bg" />}>
      <AppShellFrame header={header} hideNav={hideNav}>
        {children}
      </AppShellFrame>
    </Suspense>
  );
}

function AppShellFrame({
  children,
  header,
  hideNav = false,
}: {
  children: ReactNode;
  header?: ReactNode;
  hideNav?: boolean;
}) {
  const { user, cartCount, activeOrderCount, t } = useApp();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const { data: platform } = useQuery<PlatformNavFlags>("/api/settings");
  const hotelRole = user?.role === "hotel_owner" || user?.role === "hotel_staff";
  const { data: hotelFeaturesData } = useQuery<{ enabledFeatures: Feature[] }>(
    hotelRole ? "/api/hotels/features" : null,
  );
  const navigationReady = !hotelRole || Boolean(hotelFeaturesData);
  const hideChrome = hideNav || /\/(restaurants|items|checkout|q)(\/|$)/.test(pathname);
  const browsing = !user && pathname.startsWith("/customer");
  const items = user && navigationReady
    ? navFor(user.role, cartCount, activeOrderCount, t, user, platform, hotelFeaturesData?.enabledFeatures)
    : browsing
      ? guestBrowseNav(t)
      : [];
  const desktopItems = items.filter((item) => item.href !== "/customer/cart" || user?.role === "customer");
  const { mobileItems, moreItems } = splitMobileNav(items);
  const tabCount = mobileItems.length + (moreItems.length ? 1 : 0);
  const showChrome = !hideChrome && (user || browsing);

  return (
    <div className="min-h-dvh overflow-x-clip bg-bg text-ink">
      <div className={`lg:grid ${hideChrome ? "" : "lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[248px_minmax(0,1fr)]"}`}>
        {showChrome ? (
          <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:bg-nav lg:text-nav-ink">
            <div className="px-5 py-6">
              <Logo href={user ? homePath(user.role) : "/customer"} light />
              {user ? (
                <Link href={profileHref(user.role)} className="mt-5 block rounded-md hover:bg-white/5">
                  <p className="truncate text-sm font-medium">{user.name}</p>
                  <p className="mt-0.5 text-xs capitalize text-nav-ink/55">{user.staffRole || user.role.replaceAll("_", " ")}</p>
                </Link>
              ) : (
                <Link
                  href={loginHref(pathname)}
                  className="mt-5 block text-sm font-medium text-primary hover:underline"
                >
                  {t("auth.signIn")}
                </Link>
              )}
            </div>
            <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3">
              {desktopItems.map((item) => {
                const Icon = item.icon;
                const active = isActive(pathname, item.href, search);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors ${
                      active ? "bg-white/10 text-white" : "text-nav-ink/65 hover:bg-white/5 hover:text-nav-ink"
                    }`}
                  >
                    <Icon size={18} strokeWidth={1.75} />
                    {item.label}
                    {item.badge ? (
                      <span className="ml-auto rounded-pill bg-primary px-1.5 text-[10px] font-bold text-primary-ink">
                        {item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
            <Link href={user ? "/" : loginHref(pathname)} className="m-3 rounded-md px-3 py-2 text-sm text-nav-ink/55 hover:bg-white/5">
              {user ? t("switch.account") : t("auth.signIn")}
            </Link>
          </aside>
        ) : null}

        <div className="flex min-h-dvh min-w-0 flex-col">
          {header}
          <main
            className={`mx-auto w-full min-w-0 max-w-6xl flex-1 overflow-x-clip px-4 py-4 lg:px-6 lg:py-5 ${
              hideChrome ? "pb-8" : "pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-10"
            }`}
          >
            <div className="lux-fade">{children}</div>
          </main>
          {showChrome ? (
            <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
              <div
                className="mx-auto grid max-w-lg"
                style={{ gridTemplateColumns: `repeat(${Math.max(tabCount, 1)}, minmax(0, 1fr))` }}
              >
                {mobileItems.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(pathname, item.href, search);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`relative flex min-w-0 flex-col items-center gap-1 px-0.5 py-2 text-[11px] font-medium ${
                        active ? "text-primary" : "text-muted"
                      }`}
                    >
                      <span className="relative">
                        <Icon size={22} strokeWidth={1.75} />
                        <Badge value={item.badge} />
                      </span>
                      <span className="w-full truncate text-center">{item.label}</span>
                    </Link>
                  );
                })}
                {moreItems.length ? <MobileMoreSheet items={moreItems} pathname={pathname} search={search} /> : null}
              </div>
            </nav>
          ) : null}
          {!hideChrome && user?.role === "customer" && cartCount > 0 && !pathname.startsWith("/customer/cart") ? (
            <Link
              href="/customer/cart"
              className="fixed right-3 z-20 inline-flex h-11 items-center gap-2 rounded-md bg-header px-3 text-sm font-semibold text-header-ink shadow-card sm:right-4 lg:hidden"
              style={{ bottom: "calc(5.25rem + env(safe-area-inset-bottom))" }}
            >
              <ShoppingCart size={18} strokeWidth={1.75} />
              {t("nav.cart")}
              <span className="rounded-pill bg-primary px-1.5 text-[11px] text-primary-ink">{cartCount}</span>
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Public browse paths — no account required (reviews only; other pages need login). */
function isCustomerBrowsePath(pathname: string) {
  return pathname === "/customer/reviews" || pathname.startsWith("/customer/reviews/");
}

export function Guard({
  allow,
  children,
  allowGuestBrowse = false,
}: {
  allow: Role[];
  children: ReactNode;
  allowGuestBrowse?: boolean;
}) {
  const { user, ready, t, logout } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const guestOk =
    allowGuestBrowse && allow.includes("customer") && !user && isCustomerBrowsePath(pathname);
  const qrGuest = Boolean(user?.email.endsWith("@guest.lux"));
  const guestOutsideQr = qrGuest && !pathname.startsWith("/q/");
  const denied = ready && !guestOk && (!user || !allow.includes(user.role) || guestOutsideQr);

  useEffect(() => {
    if (!denied) return;
    // Keep query string (e.g. ?paid=promoId after Chapa) so post-login verify still runs.
    // Read from window — avoid useSearchParams here so pages using RequireAuth
    // can still prerender (Next requires Suspense around useSearchParams).
    const qs = typeof window !== "undefined" ? window.location.search : "";
    const full = pathname && pathname !== "/" ? `${pathname}${qs}` : "";
    const next = full ? `/?next=${encodeURIComponent(full)}` : "/";
    if (guestOutsideQr) {
      void logout().then(() => router.replace(next)).catch(() => router.replace("/"));
      return;
    }
    router.replace(next);
  }, [denied, guestOutsideQr, logout, pathname, router]);

  if (!ready || denied) {
    return (
      <div className="grid min-h-dvh place-items-center bg-bg text-muted">
        <p>{t("auth.loading")}</p>
      </div>
    );
  }
  return <>{children}</>;
}

export function LocationLine() {
  const { placeLabel, locating, requestLocation, t } = useApp();
  return (
    <button type="button" onClick={() => void requestLocation()} className="min-w-0 text-left">
      <p className="hidden text-[11px] uppercase tracking-[0.12em] text-header-ink/55 sm:block">{t("home.deliveringTo")}</p>
      <p className="truncate text-sm font-medium">
        {locating && !placeLabel ? t("home.locating") : placeLabel || t("home.needGps")}
      </p>
    </button>
  );
}

export function CustomerTopBar() {
  return (
    <header className="border-b border-white/10 bg-header text-header-ink">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3.5 lg:px-6">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Logo href="/customer/profile" light />
          <LocationLine />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <LanguageSwitcher compact />
          <ThemeToggle />
          <NotificationBell />
          <ProfileAvatar />
        </div>
      </div>
    </header>
  );
}
