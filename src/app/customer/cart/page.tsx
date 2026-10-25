"use client";

import { CreditCard } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/Button";
import { Card, EmptyState, QuantityStepper } from "@/components/ui/Primitives";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { pickLocalized } from "@/lib/i18n";
import { useApp } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";

export default function CartPage({ qrToken }: { qrToken?: string } = {}) {
  const { cart, cartTotal, refresh, locale, t } = useApp();
  const toast = useToast();
  const router = useRouter();

  const grouped = cart.reduce<Record<string, typeof cart>>((acc, line) => {
    acc[line.hotelId] = acc[line.hotelId] ? [...acc[line.hotelId], line] : [line];
    return acc;
  }, {});

  async function setQty(menuItemId: string, quantity: number) {
    await api("/api/cart/quantity", { method: "PATCH", body: JSON.stringify({ menuItemId, quantity }) });
    await refresh();
    if (quantity <= 0) toast(t("cart.remove"));
  }

  async function clear() {
    await api("/api/cart", { method: "DELETE" });
    await refresh();
  }

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6 lg:mb-6">
        <AppHeader
          title={t("cart.title")}
          backHref={qrToken ? `/q/${qrToken}/menu` : "/customer"}
          onClear={() => void clear()}
          signInHref={qrToken ? "/?next=%2Fcustomer" : undefined}
        />
      </div>
      {cart.length === 0 ? (
        <EmptyState
          title={t("cart.empty")}
          body={t("cart.emptyBody")}
          action={
            <Link href={qrToken ? `/q/${qrToken}/menu` : "/customer"}>
              <Button>{t("cart.exploreCta")}</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-8">
            {Object.entries(grouped).map(([hotelId, lines]) => {
              const first = lines[0];
              const name = pickLocalized(locale, first.hotelName ?? "", first.hotelNameAm, first.hotelNameOm);
              const subtotal = lines.reduce((sum, line) => sum + (line.item?.price ?? 0) * line.quantity, 0);
              return (
                <section key={hotelId}>
                  <div className="mb-3 flex items-baseline justify-between gap-3">
                    <h2 className="text-lg font-semibold tracking-tight">{name || t("nav.hotels")}</h2>
                    <span className="text-sm text-muted">
                      {t("cart.subtotal")} {formatMoney(subtotal)}
                    </span>
                  </div>
                  <div className="space-y-3">
                    {lines.map((line) => {
                      const item = line.item;
                      if (!item) return null;
                      return (
                        <Card key={line.menuItemId} className="flex items-center gap-3">
                          {item.image ? (
                            <img src={item.image} alt="" className="h-16 w-16 rounded-md object-cover" />
                          ) : (
                            <div className="h-16 w-16 rounded-md bg-surface-muted" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold tracking-tight">{pickLocalized(locale, item.name, item.nameAm, item.nameOm)}</p>
                            <p className="mt-0.5 text-sm text-muted">{formatMoney(item.price)}</p>
                          </div>
                          <QuantityStepper value={line.quantity} onChange={(next) => void setQty(item.id, next)} />
                        </Card>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
          <Card className="h-fit lg:sticky lg:top-6">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">{t("cart.total")}</p>
            <p className="mt-2 text-2xl font-semibold tracking-tight">{formatMoney(cartTotal)}</p>
            {Object.keys(grouped).length > 1 ? (
              <p className="mt-2 text-sm text-muted">{t("checkout.split", { count: Object.keys(grouped).length })}</p>
            ) : null}
            <Button
              size="lg"
              className="mt-5 w-full"
              icon={CreditCard}
              onClick={() => router.push(qrToken ? `/q/${qrToken}/checkout` : "/customer/checkout")}
            >
              {t("cart.checkout")}
            </Button>
          </Card>
        </div>
      )}
    </>
  );
}
