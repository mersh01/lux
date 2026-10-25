"use client";

import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, Steps } from "@/components/ui/Primitives";
import { Field } from "@/components/ui/Fields";
import { api } from "@/lib/api";
import {
  availableOrderTypes,
  defaultOrderType,
  hotelFulfillFlags,
  intersectFulfillFlags,
  type Fulfillment,
} from "@/lib/fulfillment";
import { formatMoney } from "@/lib/format";
import { isMsgKey, pickLocalized } from "@/lib/i18n";
import { DEFAULT_SETTINGS, platformDeliveryFee } from "@/lib/settings";
import { useApp, useQuery } from "@/lib/store";
import type { OrderType } from "@/lib/types";
import { useEffect, useMemo, useState } from "react";

type PayOptions = { methods: string[]; digitalLive: boolean; simulate: boolean };
type Rules = {
  deliveryFeePercent: number;
  enableDelivery: boolean;
  enablePickup: boolean;
  enableDineIn: boolean;
};

type AddressMode = "current" | "typed";

export default function CheckoutPage({ qrToken }: { qrToken?: string } = {}) {
  const {
    cart,
    cartTotal,
    user,
    refresh,
    t,
    locale,
    coords,
    placeLabel,
    locating,
    locationError,
    requestLocation,
  } = useApp();
  const { data: pay } = useQuery<PayOptions>("/api/payments");
  const { data: rules } = useQuery<Rules>("/api/settings");
  const [error, setError] = useState<string | null>(null);
  const [addressMode, setAddressMode] = useState<AddressMode>("current");
  const [typedAddress, setTypedAddress] = useState(user?.address ?? "");
  const [payEmail, setPayEmail] = useState("");
  const [fulfillment, setFulfillment] = useState<OrderType>("delivery");
  const [tableToken, setTableToken] = useState(qrToken || "");
  const [tableLabel, setTableLabel] = useState("");
  const [tableSession, setTableSession] = useState(Boolean(qrToken));
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [locBusy, setLocBusy] = useState(false);

  const address =
    addressMode === "current"
      ? (placeLabel.trim() || typedAddress.trim() || user?.address || "")
      : typedAddress.trim();

  const isGuest = Boolean(user?.email?.endsWith("@guest.lux"));
  const grouped = cart.reduce<Record<string, typeof cart>>((acc, line) => {
    acc[line.hotelId] = acc[line.hotelId] ? [...acc[line.hotelId], line] : [line];
    return acc;
  }, {});
  const restaurantCount = Object.keys(grouped).length;

  const types = useMemo(() => {
    const hotelFlags = intersectFulfillFlags(
      cart.map((line) =>
        hotelFulfillFlags({
          acceptsDelivery: line.acceptsDelivery,
          acceptsPickup: line.acceptsPickup,
          acceptsDineIn: line.acceptsDineIn,
        }),
      ),
    );
    return availableOrderTypes({
      hotelFlags,
      platform: {
        enableDelivery: rules?.enableDelivery !== false,
        enablePickup: rules?.enablePickup !== false,
        enableDineIn: rules?.enableDineIn !== false,
      },
      restaurantCount,
      tableSession,
    });
  }, [cart, restaurantCount, rules, tableSession]);

  const typeSelectionNeeded = types.length > 1;
  const stepLabels = typeSelectionNeeded
    ? [t("checkout.stepType"), t("checkout.stepDetails"), t("checkout.stepPay")]
    : [t("checkout.stepDetails"), t("checkout.stepPay")];
  const maxStep = stepLabels.length - 1;
  const detailStep = typeSelectionNeeded ? 1 : 0;
  const payStep = maxStep;

  useEffect(() => {
    const raw = sessionStorage.getItem("lux_table");
    if (!raw) {
      setTableToken(qrToken || "");
      setTableSession(Boolean(qrToken));
      return;
    }
    try {
      const parsed = JSON.parse(raw) as { token?: string; label?: string; hotelId?: string };
      const activeToken = qrToken || parsed.token;
      if (qrToken) {
        setTableToken(qrToken);
        setTableLabel(parsed.label || "");
        setTableSession(true);
      } else if (activeToken && cart.every((line) => !parsed.hotelId || line.hotelId === parsed.hotelId)) {
        setTableToken(activeToken);
        setTableLabel(parsed.label || "");
        setTableSession(true);
      } else {
        setTableSession(false);
      }
    } catch {
      sessionStorage.removeItem("lux_table");
      setTableToken(qrToken || "");
      setTableSession(Boolean(qrToken));
    }
  }, [cart, qrToken]);

  useEffect(() => {
    if (!types.length) return;
    // Respect the customer's explicit choice: only auto-select when the
    // current type is not available (first load, or QR session drops
    // delivery). Previously this forced dine-in on every change, so tapping
    // takeaway in a table session immediately snapped back to dine-in.
    if (types.includes(fulfillment as Fulfillment)) return;
    const prefer =
      tableSession && types.includes("dine-in")
        ? ("dine-in" as Fulfillment)
        : undefined;
    const next = defaultOrderType(types, prefer);
    if (next && next !== fulfillment) setFulfillment(next);
  }, [types, fulfillment, tableSession]);

  const typeLabel = (id: OrderType) =>
    id === "delivery" ? t("fulfill.delivery") : id === "pickup" ? t("fulfill.pickup") : t("fulfill.dineIn");

  const feePct = rules?.deliveryFeePercent ?? 10;
  // NOTE: this hook must stay above the early returns below — hooks cannot be
  // called conditionally. When cart/types change between renders (cart loads,
  // table session flips the allowed types), a hook below a return changes the
  // hook count and React crashes the whole page ("couldn't load").
  const deliveryBreakdown = useMemo(() => {
    if (fulfillment !== "delivery") return { fee: 0, grand: cartTotal };
    let fee = 0;
    for (const lines of Object.values(grouped)) {
      const sub = lines.reduce((sum, line) => sum + (line.item?.price ?? 0) * line.quantity, 0);
      fee += platformDeliveryFee(sub, "delivery", lines[0]?.deliveryMode, {
        ...DEFAULT_SETTINGS,
        deliveryFeePercent: feePct,
      });
    }
    return { fee, grand: cartTotal + fee };
  }, [fulfillment, grouped, cartTotal, feePct]);

  if (cart.length === 0) {
    return <EmptyState title={t("cart.empty")} body={t("cart.emptyBody")} />;
  }

  if (!types.length) {
    return <EmptyState title={t("fulfill.none")} body={t("fulfill.noneBody")} />;
  }

  const showTypePicker = typeSelectionNeeded && step === 0;
  const showDetails = step === detailStep;
  const showPay = step === payStep;

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6 lg:mb-6">
        <AppHeader
          title={t("checkout.title")}
          backHref={qrToken ? `/q/${qrToken}/cart` : "/customer/cart"}
          signInHref={qrToken ? "/?next=%2Fcustomer" : undefined}
        />
      </div>
      <Steps steps={stepLabels} current={step} />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {showTypePicker ? (
            <Card>
              <h2 className="font-semibold tracking-tight">{t("fulfill.how")}</h2>
              {tableSession ? (
                <p className="mt-2 text-sm text-muted">{t("fulfill.qrHint")}</p>
              ) : null}
              <div className="mt-4 grid gap-2">
                {types.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFulfillment(id)}
                    className={`rounded-md border px-4 py-3 text-left text-sm font-medium transition-colors ${
                      fulfillment === id ? "border-header bg-header text-header-ink" : "border-line bg-surface hover:border-ink/20"
                    }`}
                  >
                    {typeLabel(id)}
                  </button>
                ))}
              </div>
            </Card>
          ) : null}
          {showDetails ? (
            <Card>
              {!typeSelectionNeeded ? (
                <p className="mb-3 text-sm text-muted">
                  {t("fulfill.onlyOne", { type: typeLabel(fulfillment) })}
                </p>
              ) : null}
              {fulfillment === "delivery" ? (
                <div className="space-y-4">
                  <div>
                    <h2 className="font-semibold tracking-tight">{t("checkout.addressHow")}</h2>
                    <p className="mt-1 text-sm text-muted">{t("checkout.addressHowBody")}</p>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAddressMode("current");
                        setError(null);
                      }}
                      className={`rounded-md border px-4 py-3 text-left text-sm font-medium transition-colors ${
                        addressMode === "current"
                          ? "border-header bg-header text-header-ink"
                          : "border-line bg-surface hover:border-ink/20"
                      }`}
                    >
                      {t("checkout.addressCurrent")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddressMode("typed");
                        setError(null);
                      }}
                      className={`rounded-md border px-4 py-3 text-left text-sm font-medium transition-colors ${
                        addressMode === "typed"
                          ? "border-header bg-header text-header-ink"
                          : "border-line bg-surface hover:border-ink/20"
                      }`}
                    >
                      {t("checkout.addressType")}
                    </button>
                  </div>
                  {addressMode === "current" ? (
                    <div className="rounded-md border border-line bg-surface-muted/50 px-4 py-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                        {t("checkout.addressCurrent")}
                      </p>
                      <p className="mt-1.5 text-sm font-medium">
                        {locating || locBusy
                          ? t("home.locating")
                          : placeLabel.trim() || t("home.needGps")}
                      </p>
                      {locationError ? (
                        <p className="mt-2 text-sm text-badge">{t(locationError)}</p>
                      ) : null}
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        className="mt-3"
                        disabled={locating || locBusy}
                        onClick={async () => {
                          setLocBusy(true);
                          setError(null);
                          try {
                            const point = await requestLocation();
                            if (!point) setError(t("checkout.addressNeedGps"));
                          } finally {
                            setLocBusy(false);
                          }
                        }}
                      >
                        {locating || locBusy ? t("home.locating") : t("checkout.addressUseGps")}
                      </Button>
                    </div>
                  ) : (
                    <Field
                      label={t("checkout.address")}
                      value={typedAddress}
                      onChange={(event) => setTypedAddress(event.target.value)}
                      placeholder={t("checkout.addressPlaceholder")}
                    />
                  )}
                </div>
              ) : fulfillment === "dine-in" ? (
                <p className="text-sm font-medium">
                  {tableLabel ? t("table.seated", { name: tableLabel }) : t("fulfill.dineIn")}
                </p>
              ) : (
                <p className="text-sm text-muted">{t("fulfill.pickup")}</p>
              )}
            </Card>
          ) : null}
          {showPay ? (
            <Card>
              <h2 className="font-semibold tracking-tight">{t("checkout.chapa")}</h2>
              <p className="mt-2 text-sm text-muted">{t("checkout.digitalHint")}</p>
              {isGuest ? (
                <div className="mt-4">
                  <Field
                    type="email"
                    label={t("checkout.payEmail")}
                    value={payEmail}
                    onChange={(event) => setPayEmail(event.target.value)}
                    placeholder="you@email.com"
                    required
                  />
                </div>
              ) : null}
              {!pay?.digitalLive ? (
                <p className="mt-3 text-sm text-badge">{t("payment.unavailable")}</p>
              ) : (
                <p className="mt-3 text-sm text-muted">{t("checkout.chapaRedirect")}</p>
              )}
            </Card>
          ) : null}
          <div className="flex gap-2">
            {step > 0 ? (
              <Button variant="secondary" onClick={() => setStep((value) => value - 1)}>
                {t("checkout.back")}
              </Button>
            ) : null}
            {step < maxStep ? (
              <Button
                className="flex-1"
                onClick={() => {
                  if (step === detailStep && fulfillment === "delivery") {
                    if (addressMode === "current" && !placeLabel.trim() && !coords) {
                      setError(t("checkout.addressNeedGps"));
                      return;
                    }
                    if (addressMode === "typed" && !typedAddress.trim()) {
                      setError(t("checkout.addressRequired"));
                      return;
                    }
                    if (!address.trim()) {
                      setError(t("checkout.addressRequired"));
                      return;
                    }
                  }
                  setError(null);
                  setStep((value) => value + 1);
                }}
              >
                {t("checkout.next")}
              </Button>
            ) : null}
          </div>
        </div>
        <Card className="h-fit lg:sticky lg:top-6">
          <ul className="space-y-3">
            {Object.entries(grouped).map(([hotelId, lines]) => {
              const first = lines[0];
              const name = pickLocalized(locale, first.hotelName ?? "", first.hotelNameAm, first.hotelNameOm);
              const subtotal = lines.reduce((sum, line) => sum + (line.item?.price ?? 0) * line.quantity, 0);
              return (
                <li key={hotelId}>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-semibold">{name || t("nav.hotels")}</p>
                    <p className="text-sm font-semibold">{formatMoney(subtotal)}</p>
                  </div>
                  <ul className="mt-2 space-y-1 text-sm text-muted">
                    {lines.map((line) =>
                      line.item ? (
                        <li key={line.menuItemId} className="flex justify-between gap-3">
                          <span>
                            {line.quantity}× {pickLocalized(locale, line.item.name, line.item.nameAm, line.item.nameOm)}
                          </span>
                          <span>{formatMoney(line.item.price * line.quantity)}</span>
                        </li>
                      ) : null,
                    )}
                  </ul>
                </li>
              );
            })}
          </ul>
          {restaurantCount > 1 ? (
            <p className="mt-3 text-sm text-muted">{t("checkout.split", { count: restaurantCount })}</p>
          ) : null}
          <div className="mt-4 space-y-1 text-sm">
            <div className="flex justify-between gap-3">
              <span className="text-muted">{t("checkout.subtotal")}</span>
              <span>{formatMoney(cartTotal)}</span>
            </div>
            {fulfillment === "delivery" ? (
              <div className="flex justify-between gap-3">
                <span className="text-muted">
                  {deliveryBreakdown.fee > 0
                    ? t("checkout.platformDeliveryFee", { pct: feePct })
                    : t("checkout.inhouseDelivery")}
                </span>
                <span>{deliveryBreakdown.fee > 0 ? formatMoney(deliveryBreakdown.fee) : "—"}</span>
              </div>
            ) : null}
            <div className="flex justify-between gap-3">
              <span className="text-muted">{t("checkout.orderType")}</span>
              <span>{typeLabel(fulfillment)}</span>
            </div>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight">{formatMoney(deliveryBreakdown.grand)}</p>
          {error ? <p className="mt-2 text-sm text-badge">{error}</p> : null}
          {showPay ? (
            <Button
              className="mt-4 w-full"
              size="lg"
              disabled={busy || !pay?.digitalLive}
              onClick={async () => {
                setError(null);
                if (isGuest && !payEmail.trim()) {
                  setError(t("checkout.emailRequired"));
                  return;
                }
                setBusy(true);
                try {
                  if (fulfillment === "delivery") {
                    if (!address.trim()) {
                      setError(t("checkout.addressRequired"));
                      setBusy(false);
                      return;
                    }
                    if (addressMode === "current" && !coords) {
                      const got = await requestLocation();
                      if (!got) {
                        setError(t("checkout.addressNeedGps"));
                        setBusy(false);
                        return;
                      }
                    }
                    if (address !== user?.address) {
                      await api("/api/auth/me", { method: "PATCH", body: JSON.stringify({ address }) });
                    }
                  }
                  const point =
                    fulfillment === "delivery"
                      ? addressMode === "current"
                        ? (coords ?? (await requestLocation()))
                        : coords
                      : null;
                  const result = await api<{ checkoutUrl?: string; orders: { id: string }[] }>("/api/orders", {
                    method: "POST",
                    body: JSON.stringify({
                      type: fulfillment,
                      address: fulfillment === "delivery" ? address : "",
                      lat: point?.lat,
                      lng: point?.lng,
                      paymentMethod: "chapa",
                      paymentEmail: isGuest ? payEmail.trim() : undefined,
                      source: tableSession ? "qr" : "web",
                      // Keep table context for QR sessions (blocks delivery server-side).
                      tableToken: tableSession ? tableToken : fulfillment === "dine-in" ? tableToken : undefined,
                    }),
                  });
                  if (tableSession) sessionStorage.removeItem("lux_table");
                  await refresh();
                  if (result.checkoutUrl) {
                    window.location.href = result.checkoutUrl;
                    return;
                  }
                  setError(t("payment.chapaFailed"));
                } catch (err) {
                  const message = err instanceof Error ? err.message : "Checkout failed";
                  setError(isMsgKey(message) ? t(message) : message || t("ui.errorBody"));
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? t("auth.loading") : t("checkout.payNow")}
            </Button>
          ) : null}
        </Card>
      </div>
    </>
  );
}
