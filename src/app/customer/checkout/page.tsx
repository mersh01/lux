"use client";

import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, Steps } from "@/components/ui/Primitives";
import { Field } from "@/components/ui/Fields";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { isMsgKey, pickLocalized } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import type { OrderType, PaymentMethod } from "@/lib/types";
import { useEffect, useMemo, useState } from "react";

type PayOptions = { methods: PaymentMethod[]; digitalLive: boolean; simulate: boolean };

export default function CheckoutPage() {
  const { cart, cartTotal, user, refresh, t, locale, coords, requestLocation } = useApp();
  const router = useRouter();
  const { data: pay } = useQuery<PayOptions>("/api/payments");
  const [error, setError] = useState<string | null>(null);
  const [address, setAddress] = useState(user?.address ?? "");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [fulfillment, setFulfillment] = useState<OrderType>("delivery");
  const [tableToken, setTableToken] = useState("");
  const [tableLabel, setTableLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);

  const grouped = cart.reduce<Record<string, typeof cart>>((acc, line) => {
    acc[line.hotelId] = acc[line.hotelId] ? [...acc[line.hotelId], line] : [line];
    return acc;
  }, {});
  const restaurantCount = Object.keys(grouped).length;
  const methods = pay?.methods?.length ? pay.methods : (["cash"] as PaymentMethod[]);
  const allowed = useMemo(() => {
    const lines = cart;
    return {
      delivery: lines.every((line) => line.acceptsDelivery !== false),
      pickup: lines.every((line) => line.acceptsPickup !== false),
      "dine-in": lines.every((line) => line.acceptsDineIn !== false) && restaurantCount === 1,
    };
  }, [cart, restaurantCount]);

  useEffect(() => {
    const raw = sessionStorage.getItem("lux_table");
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as { token?: string; label?: string; hotelId?: string };
      if (parsed.token && cart.every((line) => !parsed.hotelId || line.hotelId === parsed.hotelId)) {
        setTableToken(parsed.token);
        setTableLabel(parsed.label || "");
        setFulfillment("dine-in");
      }
    } catch {
      sessionStorage.removeItem("lux_table");
    }
  }, [cart]);

  useEffect(() => {
    if (!allowed[fulfillment]) {
      const next = (["delivery", "pickup", "dine-in"] as OrderType[]).find((id) => allowed[id]);
      if (next) setFulfillment(next);
    }
  }, [allowed, fulfillment]);

  if (cart.length === 0) {
    return <EmptyState title={t("cart.empty")} body={t("cart.emptyBody")} />;
  }

  const types = (
    [
      ["delivery", t("fulfill.delivery"), allowed.delivery],
      ["pickup", t("fulfill.pickup"), allowed.pickup],
      ["dine-in", t("fulfill.dineIn"), allowed["dine-in"]],
    ] as const
  ).filter(([, , ok]) => ok);

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6 lg:mb-6">
        <AppHeader title={t("checkout.title")} backHref="/customer/cart" />
      </div>
      <Steps
        steps={[t("checkout.stepType"), t("checkout.stepDetails"), t("checkout.stepPay"), t("checkout.stepConfirm")]}
        current={step}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {step === 0 ? (
            <Card>
              <h2 className="font-semibold tracking-tight">{t("fulfill.how")}</h2>
              <div className="mt-4 grid gap-2">
                {types.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFulfillment(id)}
                    className={`rounded-md border px-4 py-3 text-left text-sm font-medium transition-colors ${
                      fulfillment === id ? "border-header bg-header text-header-ink" : "border-line bg-surface hover:border-ink/20"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </Card>
          ) : null}
          {step === 1 ? (
            <Card>
              {fulfillment === "delivery" ? (
                <Field label={t("checkout.address")} value={address} onChange={(event) => setAddress(event.target.value)} />
              ) : fulfillment === "dine-in" ? (
                <p className="text-sm font-medium">
                  {tableLabel ? t("table.seated", { name: tableLabel }) : t("fulfill.dineIn")}
                </p>
              ) : (
                <p className="text-sm text-muted">{t("fulfill.pickup")}</p>
              )}
            </Card>
          ) : null}
          {step === 2 ? (
            <Card>
              <h2 className="font-semibold tracking-tight">{t("checkout.payHow")}</h2>
              <div className="mt-4 grid gap-2">
                {methods.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setMethod(id)}
                    className={`rounded-md border px-4 py-3 text-left text-sm font-medium ${
                      method === id ? "border-header bg-header text-header-ink" : "border-line"
                    }`}
                  >
                    {t(`checkout.${id}` as "checkout.cash")}
                  </button>
                ))}
              </div>
              <p className="mt-4 text-sm text-muted">{method === "cash" ? t("checkout.cashHint") : t("checkout.digitalHint")}</p>
            </Card>
          ) : null}
          {step === 3 ? (
            <Card>
              <h2 className="font-semibold tracking-tight">{t("checkout.stepConfirm")}</h2>
              <p className="mt-2 text-sm text-muted">
                {t(`fulfill.${fulfillment === "dine-in" ? "dineIn" : fulfillment}` as "fulfill.delivery")}
                {tableLabel ? ` · ${t("table.seated", { name: tableLabel })}` : ""}
              </p>
              <p className="mt-1 text-sm text-muted">{t(`checkout.${method}` as "checkout.cash")}</p>
            </Card>
          ) : null}
          <div className="flex gap-2">
            {step > 0 ? (
              <Button variant="secondary" onClick={() => setStep((value) => value - 1)}>
                {t("checkout.back")}
              </Button>
            ) : null}
            {step < 3 ? (
              <Button className="flex-1" onClick={() => setStep((value) => value + 1)}>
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
          <p className="mt-4 text-2xl font-semibold tracking-tight">{formatMoney(cartTotal)}</p>
          {error ? <p className="mt-2 text-sm text-badge">{error}</p> : null}
          {step === 3 ? (
            <Button
              className="mt-4 w-full"
              size="lg"
              disabled={busy}
              onClick={async () => {
                setError(null);
                setBusy(true);
                try {
                  if (address !== user?.address) {
                    await api("/api/auth/me", { method: "PATCH", body: JSON.stringify({ address }) });
                  }
                  const point = fulfillment === "delivery" ? (coords ?? (await requestLocation())) : null;
                  const result = await api<{ checkoutUrl?: string; simulate?: boolean; orders: { id: string }[] }>(
                    "/api/orders",
                    {
                      method: "POST",
                      body: JSON.stringify({
                        type: fulfillment,
                        address: fulfillment === "delivery" ? address : "",
                        lat: point?.lat,
                        lng: point?.lng,
                        paymentMethod: method,
                        tableToken: fulfillment === "dine-in" ? tableToken : undefined,
                      }),
                    },
                  );
                  if (fulfillment === "dine-in") sessionStorage.removeItem("lux_table");
                  await refresh();
                  if (result.checkoutUrl) {
                    window.location.href = result.checkoutUrl;
                    return;
                  }
                  router.push("/customer/orders");
                } catch (err) {
                  const message = err instanceof Error ? err.message : "Checkout failed";
                  setError(isMsgKey(message) ? t(message) : t("ui.errorBody"));
                } finally {
                  setBusy(false);
                }
              }}
            >
              {restaurantCount > 1 ? t("checkout.placeMany", { count: restaurantCount }) : t("checkout.place")}
            </Button>
          ) : null}
        </Card>
      </div>
    </>
  );
}
