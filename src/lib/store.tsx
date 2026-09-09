"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { ToastProvider } from "@/components/ui/Toast";
import { api } from "./api";
import { translate, type Locale, type MsgKey } from "./i18n";
import type { CartLine, Role, ThemeName, User } from "./types";
import { fetchPlaceLabel, type LatLng } from "./geo";

type MeResponse = {
  user: User | null;
  cart: CartLine[];
  cartTotal: number;
  activeOrderCount: number;
  unreadNotifications?: number;
  needsSetup: boolean;
};

type AppContextValue = {
  ready: boolean;
  needsSetup: boolean;
  user: User | null;
  theme: ThemeName;
  dark: boolean;
  cart: CartLine[];
  cartCount: number;
  cartTotal: number;
  activeOrderCount: number;
  unreadNotifications: number;
  coords: LatLng | null;
  placeLabel: string;
  locating: boolean;
  requestLocation: () => Promise<LatLng | null>;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  switchRole: (role: Role) => Promise<User>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    role?: "customer" | "delivery";
  }) => Promise<User>;
  setupAdmin: (input: { name: string; email: string; password: string }) => Promise<User>;
  logout: () => Promise<void>;
  toggleDark: () => void;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: MsgKey, vars?: Record<string, string | number>) => string;
};

const AppContext = createContext<AppContextValue | null>(null);

function roleTheme(role: Role | undefined): ThemeName {
  if (role === "hotel_owner" || role === "hotel_staff") return "hotel";
  if (role === "delivery") return "delivery";
  if (role === "admin") return "admin";
  return "customer";
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartTotal, setCartTotal] = useState(0);
  const [activeOrderCount, setActiveOrderCount] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [dark, setDark] = useState(false);
  const [locale, setLocaleState] = useState<Locale>("en");
  const [coords, setCoords] = useState<LatLng | null>(null);
  const [placeLabel, setPlaceLabel] = useState("");
  const [locating, setLocating] = useState(false);

  const applyMe = useCallback((data: MeResponse) => {
    setUser(data.user);
    setCart(data.cart ?? []);
    setCartTotal(data.cartTotal ?? 0);
    setActiveOrderCount(data.activeOrderCount ?? 0);
    setUnreadNotifications(data.unreadNotifications ?? 0);
    setNeedsSetup(data.needsSetup);
    if (data.user?.lat && data.user?.lng) {
      setCoords((current) => current ?? { lat: data.user!.lat!, lng: data.user!.lng! });
    }
  }, []);

  const refresh = useCallback(async () => {
    const data = await api<MeResponse>("/api/auth/me");
    applyMe(data);
  }, [applyMe]);

  useEffect(() => {
    const stored = localStorage.getItem("lux-dark");
    if (stored === "1") setDark(true);
    const lang = localStorage.getItem("lux-locale");
    if (lang === "am" || lang === "om" || lang === "en") setLocaleState(lang);
    refresh()
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, [refresh]);

  useEffect(() => {
    if (!ready || !user) return;
    const timer = window.setInterval(() => {
      void refresh();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [ready, user, refresh]);

  const requestLocation = useCallback(async () => {
    if (!navigator.geolocation) return null;
    setLocating(true);
    try {
      const point = await new Promise<LatLng | null>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
          () => resolve(null),
          { enableHighAccuracy: true, timeout: 8000 },
        );
      });
      if (!point) return null;
      setCoords(point);
      const label = await fetchPlaceLabel(point);
      if (label) setPlaceLabel(label);
      try {
        const data = await api<MeResponse>("/api/auth/me", {
          method: "PATCH",
          body: JSON.stringify(label ? { ...point, address: label } : point),
        });
        applyMe(data);
      } catch {
        /* location is still used locally */
      }
      return point;
    } finally {
      setLocating(false);
    }
  }, [applyMe]);

  useEffect(() => {
    if (!ready) return;
    void requestLocation();
  }, [ready, requestLocation]);

  const theme = roleTheme(user?.role);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = locale === "am" ? "am" : locale === "om" ? "om" : "en";
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.classList.toggle("amharic", locale === "am");
  }, [theme, dark, locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    localStorage.setItem("lux-locale", next);
  }, []);

  const t = useCallback((key: MsgKey, vars?: Record<string, string | number>) => translate(locale, key, vars), [locale]);

  const login = useCallback(
    async (email: string, password: string) => {
      const data = await api<MeResponse & { user: User }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      applyMe({ ...data, needsSetup: false });
      return data.user;
    },
    [applyMe],
  );

  const switchRole = useCallback(
    async (role: Role) => {
      const data = await api<MeResponse & { user: User }>("/api/auth/role", {
        method: "POST",
        body: JSON.stringify({ role }),
      });
      applyMe({ ...data, needsSetup: false });
      return data.user;
    },
    [applyMe],
  );

  const register = useCallback(
    async (input: {
      name: string;
      email: string;
      password: string;
      phone?: string;
      role?: "customer" | "delivery";
    }) => {
      const data = await api<MeResponse & { user: User }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(input),
      });
      applyMe({ ...data, needsSetup: false });
      return data.user;
    },
    [applyMe],
  );

  const setupAdmin = useCallback(
    async (input: { name: string; email: string; password: string }) => {
      const data = await api<MeResponse & { user: User }>("/api/setup", {
        method: "POST",
        body: JSON.stringify(input),
      });
      applyMe({ ...data, needsSetup: false });
      return data.user;
    },
    [applyMe],
  );

  const logout = useCallback(async () => {
    await api("/api/auth/logout", { method: "POST" });
    setUser(null);
    setCart([]);
    setCartTotal(0);
    setActiveOrderCount(0);
    setUnreadNotifications(0);
    setCoords(null);
    setPlaceLabel("");
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      needsSetup,
      user,
      theme,
      dark,
      cart,
      cartCount: cart.reduce((sum, line) => sum + line.quantity, 0),
      cartTotal,
      activeOrderCount,
      unreadNotifications,
      coords,
      placeLabel,
      locating,
      requestLocation,
      refresh,
      login,
      switchRole,
      register,
      setupAdmin,
      logout,
      locale,
      setLocale,
      t,
      toggleDark: () =>
        setDark((current) => {
          const next = !current;
          localStorage.setItem("lux-dark", next ? "1" : "0");
          return next;
        }),
    }),
    [
      ready,
      needsSetup,
      user,
      theme,
      dark,
      cart,
      cartTotal,
      activeOrderCount,
      unreadNotifications,
      coords,
      placeLabel,
      locating,
      requestLocation,
      refresh,
      login,
      switchRole,
      register,
      setupAdmin,
      logout,
      locale,
      setLocale,
      t,
    ],
  );

  return (
    <AppContext.Provider value={value}>
      <ToastProvider>{children}</ToastProvider>
    </AppContext.Provider>
  );
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used within AppProvider");
  return value;
}

export function useQuery<T>(path: string | null, extra?: unknown) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(path));

  const reload = useCallback(async () => {
    if (!path) {
      setData(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      setData(await api<T>(path));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [path, extra]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, loading, reload, setData };
}
