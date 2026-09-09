"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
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
  Settings,
  ShoppingCart,
  Sun,
  Trash2,
  UserRound,
  Users,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "@/components/brand/Logo";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Primitives";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { NotificationBell } from "@/components/layout/NotificationBell";
import { RoleSwitcher } from "@/components/layout/RoleSwitcher";
import { badgeLabel } from "@/lib/format";
import { useApp } from "@/lib/store";
import type { MsgKey } from "@/lib/i18n";
import type { Role, User } from "@/lib/types";
import { canSeeHotelNav } from "@/lib/staff";
import { homePath } from "@/lib/types";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: string;
  mobile?: boolean;
};

function navFor(
  role: Role,
  cartCount: number,
  activeOrders: number,
  t: (key: MsgKey) => string,
  user?: User | null,
): NavItem[] {
  if (role === "customer") {
    return [
      { href: "/customer", label: t("nav.home"), icon: Home, mobile: true },
      { href: "/customer/orders", label: t("nav.orders"), icon: ClipboardList, badge: badgeLabel(activeOrders), mobile: true },
      { href: "/customer/bookings", label: t("nav.bookings"), icon: Bookmark, mobile: true },
      { href: "/customer/favorites", label: t("nav.favorites"), icon: Heart, mobile: true },
      { href: "/customer/cart", label: t("nav.cart"), icon: ShoppingCart, badge: badgeLabel(cartCount) },
      { href: "/customer/profile", label: t("nav.profile"), icon: UserRound, mobile: true },
    ];
  }
  if (role === "hotel_owner" || role === "hotel_staff") {
    return [
      { href: "/hotel", label: t("nav.dashboard"), icon: LayoutDashboard, mobile: true },
      { href: "/hotel/orders", label: t("nav.orders"), icon: ClipboardList, badge: badgeLabel(activeOrders), mobile: true },
      { href: "/hotel/orders?view=kitchen", label: t("nav.kitchen"), icon: UtensilsCrossed, mobile: true },
      { href: "/hotel/menu", label: t("nav.menu"), icon: UtensilsCrossed },
      { href: "/hotel/rooms", label: t("nav.rooms"), icon: Hotel, mobile: true },
      { href: "/hotel/tables", label: t("nav.tables"), icon: ClipboardList },
      { href: "/hotel/staff", label: t("nav.staff"), icon: Users },
    ].filter((item) => canSeeHotelNav({ role, staffRole: user?.staffRole, permissions: user?.permissions }, item.href));
  }
  if (role === "delivery") {
    return [
      { href: "/delivery", label: t("nav.jobs"), icon: Bike, mobile: true },
      { href: "/delivery/active", label: t("nav.active"), icon: ClipboardList, mobile: true },
      { href: "/delivery/earnings", label: t("nav.pay"), icon: Wallet, mobile: true },
      { href: "/delivery/profile", label: t("nav.profile"), icon: UserRound, mobile: true },
    ];
  }
  return [
    { href: "/admin", label: t("nav.overview"), icon: LayoutDashboard, mobile: true },
    { href: "/admin/hotels", label: t("nav.hotels"), icon: Hotel, mobile: true },
    { href: "/admin/orders", label: t("nav.orders"), icon: ClipboardList, mobile: true },
    { href: "/admin/users", label: t("nav.users"), icon: Users, mobile: true },
    { href: "/admin/promos", label: t("nav.promos"), icon: Megaphone, mobile: true },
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

export function AppHeader({
  title,
  subtitle,
  backHref,
  brand,
  onClear,
}: {
  title: string;
  subtitle?: string;
  backHref?: string;
  brand?: boolean;
  onClear?: () => void;
}) {
  const { user } = useApp();
  return (
    <header className="border-b border-white/10 bg-header text-header-ink">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          {backHref ? (
            <Link href={backHref} aria-label="Back" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10">
              <ArrowLeft size={20} strokeWidth={1.75} />
            </Link>
          ) : brand ? (
            <Logo href={user ? homePath(user.role) : "/"} light compact={false} />
          ) : null}
          <div className="min-w-0">
            {brand ? (
              <p className="truncate text-xs text-header-ink/70">{subtitle || title}</p>
            ) : (
              <>
                <h1 className="truncate text-base font-semibold tracking-tight">{title}</h1>
                {subtitle ? <p className="truncate text-xs text-header-ink/65">{subtitle}</p> : null}
              </>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <RoleSwitcher compact />
          <LanguageSwitcher compact />
          <ThemeToggle />
          {onClear ? (
            <button type="button" onClick={onClear} aria-label="Clear" className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10">
              <Trash2 size={18} strokeWidth={1.75} />
            </button>
          ) : (
            <NotificationBell />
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
  const hideChrome = hideNav || /\/(restaurants|items|checkout|q)(\/|$)/.test(pathname);
  const items = user ? navFor(user.role, cartCount, activeOrderCount, t, user) : [];
  const desktopItems = items.filter((item) => item.href !== "/customer/cart" || user?.role === "customer");
  const mobileItems = items.filter((item) => item.mobile).slice(0, 5);

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <div className={`lg:grid ${hideChrome ? "" : "lg:grid-cols-[248px_1fr]"}`}>
        {!hideChrome && user ? (
          <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:bg-nav lg:text-nav-ink">
            <div className="px-5 py-6">
              <Logo href={homePath(user.role)} light />
              <p className="mt-5 truncate text-sm font-medium">{user.name}</p>
              <p className="mt-0.5 text-xs capitalize text-nav-ink/55">{user.staffRole || user.role.replaceAll("_", " ")}</p>
              <div className="mt-4">
                <RoleSwitcher />
              </div>
            </div>
            <nav className="flex flex-1 flex-col gap-0.5 px-3">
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
            <Link href="/" className="m-3 rounded-md px-3 py-2 text-sm text-nav-ink/55 hover:bg-white/5">
              {t("switch.account")}
            </Link>
          </aside>
        ) : null}

        <div className="flex min-h-dvh flex-col">
          {header}
          <main className={`mx-auto w-full max-w-6xl flex-1 px-4 py-5 lg:px-6 ${hideChrome ? "pb-8" : "pb-24 lg:pb-10"}`}>
            <div className="lux-fade">{children}</div>
          </main>
          {!hideChrome && user ? (
            <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 backdrop-blur lg:hidden">
              <div className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${Math.max(mobileItems.length, 1)}, minmax(0, 1fr))` }}>
                {mobileItems.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(pathname, item.href, search);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${
                        active ? "text-primary" : "text-muted"
                      }`}
                    >
                      <span className="relative">
                        <Icon size={22} strokeWidth={1.75} />
                        <Badge value={item.badge} />
                      </span>
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </nav>
          ) : null}
          {!hideChrome && user?.role === "customer" && cartCount > 0 && !pathname.startsWith("/customer/cart") ? (
            <Link
              href="/customer/cart"
              className="fixed bottom-24 right-4 z-20 inline-flex h-12 items-center gap-2 rounded-md bg-header px-4 text-sm font-semibold text-header-ink shadow-card lg:hidden"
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

export function Guard({
  allow,
  children,
}: {
  allow: Role[];
  children: ReactNode;
}) {
  const { user, ready, t } = useApp();
  const router = useRouter();
  const denied = ready && (!user || !allow.includes(user.role));

  useEffect(() => {
    if (denied) router.replace("/");
  }, [denied, router]);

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
  const { user, placeLabel, locating, requestLocation, t } = useApp();
  const area = placeLabel || user?.address?.split(",").slice(0, 2).join(", ").trim();
  return (
    <button type="button" onClick={() => void requestLocation()} className="min-w-0 text-left">
      <p className="text-[11px] uppercase tracking-[0.12em] text-header-ink/55">{t("home.deliveringTo")}</p>
      <p className="truncate text-sm font-medium">
        {locating && !placeLabel ? t("home.locating") : area || t("address.unset")}
      </p>
    </button>
  );
}

export function CustomerTopBar() {
  const { user } = useApp();
  return (
    <header className="border-b border-white/10 bg-header text-header-ink">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Logo href="/customer" light />
          <LocationLine />
        </div>
        <div className="flex items-center gap-1.5">
          <LanguageSwitcher compact />
          <ThemeToggle />
          <NotificationBell />
          <Avatar name={user?.name} className="bg-white/10 text-header-ink" />
        </div>
      </div>
    </header>
  );
}
