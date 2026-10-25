"use client";

import Link from "next/link";
import { ShoppingCart, Store } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { VendorLine } from "@/components/customer/Cards";
import { QrSignInLink } from "@/components/customer/QrSignInLink";
import { Button } from "@/components/ui/Button";
import { HeartButton } from "@/components/ui/HeartButton";
import { EmptyState } from "@/components/ui/Primitives";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errorText";
import { formatMoney } from "@/lib/format";
import { isMsgKey, pickLocalized } from "@/lib/i18n";
import { useApp, useQuery } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";
import type { Hotel, MenuItem } from "@/lib/types";

export default function ItemDetailsPage({ qrToken }: { qrToken?: string } = {}) {
  const params = useParams<{ id?: string; itemId?: string }>();
  const itemId = params.id || params.itemId;
  const router = useRouter();
  const toast = useToast();
  const { refresh, locale, t } = useApp();
  const tableQuery = qrToken ? `?table=${encodeURIComponent(qrToken)}` : "";
  const { data: item, error, reload } = useQuery<MenuItem>(
    itemId ? `/api/menu/${itemId}${tableQuery}` : null,
  );
  const { data: hotel } = useQuery<Hotel>(item ? `/api/hotels/${item.hotelId}${tableQuery}` : null);

  if (error) {
    return (
      <EmptyState
        title={isMsgKey(error) ? t(error) : t("item.missing")}
        body={error === "city.blocked" ? t("city.blockedBody") : error}
      />
    );
  }
  if (!item) return <EmptyState title={t("auth.loading")} body={t("item.loadingBody")} />;

  const dish = item;
  const hotelName =
    pickLocalized(locale, dish.hotelName ?? "", dish.hotelNameAm, dish.hotelNameOm) ||
    (hotel ? pickLocalized(locale, hotel.name, hotel.nameAm, hotel.nameOm) : "");

  async function toggleLike() {
    try {
      await api(`/api/menu/${dish.id}/like`, { method: "POST" });
      await reload();
    } catch (err) {
      toast(errorText(err, t));
    }
  }

  return (
    <div className="-mx-4 -mt-4 lg:-mx-6">
      <header className="flex items-center gap-3 px-4 py-4">
        <button type="button" onClick={() => router.back()} className="grid h-10 w-10 place-items-center rounded-full border border-line" aria-label={t("ui.back")}>
          ←
        </button>
        <h1 className="flex-1 text-center text-base font-semibold tracking-tight">{t("item.details")}</h1>
        {qrToken ? (
          <QrSignInLink href="/?next=%2Fcustomer" className="grid h-10 w-10 place-items-center rounded-full border border-line text-primary">
            {t("auth.signIn")}
          </QrSignInLink>
        ) : (
          <span className="w-10" />
        )}
      </header>
      <div className="mx-auto grid max-w-4xl gap-8 px-4 pb-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
        <div className="relative">
          {item.image ? (
            <img src={item.image} alt={item.name} className="aspect-[4/3] w-full rounded-lg object-cover" />
          ) : (
            <div className="grid aspect-[4/3] place-items-center rounded-lg bg-surface-muted">No photo</div>
          )}
          <div className="absolute right-3 top-3 rounded-full bg-surface/90 p-1.5 shadow-card">
            <HeartButton
              liked={item.liked}
              count={item.likes}
              onClick={() => void toggleLike()}
            />
          </div>
        </div>
        <div>
          <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">
            {pickLocalized(locale, item.name, item.nameAm, item.nameOm)}
          </h2>
          <p className="mt-2 text-xl font-semibold md:text-2xl">{formatMoney(item.price)}</p>
          {hotelName ? (
            <Link
              href={qrToken ? `/q/${qrToken}/menu` : `/customer/restaurants/${item.hotelId}`}
              className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-accent hover:underline"
            >
              <Store size={16} strokeWidth={1.75} />
              {hotelName}
            </Link>
          ) : null}
          <p className="mt-3 text-sm text-muted">
            {pickLocalized(locale, item.description, item.descriptionAm, item.descriptionOm)}
          </p>
          {hotel ? (
            <div className="mt-4">
              <VendorLine hotel={hotel} />
            </div>
          ) : null}
          <Button
            size="lg"
            className="mt-8 w-full"
            icon={ShoppingCart}
            onClick={async () => {
              // If the guest arrived via a table QR, forward the seated token so
              // the cart city-gate is bypassed for this hotel's items.
              let tableToken: string | undefined = qrToken;
              if (!qrToken) {
                try {
                  const raw = sessionStorage.getItem("lux_table");
                  const parsed = raw ? (JSON.parse(raw) as { token?: string; hotelId?: string }) : null;
                  if (parsed?.token && (!parsed.hotelId || parsed.hotelId === item.hotelId)) {
                    tableToken = parsed.token;
                  }
                } catch {
                  tableToken = undefined;
                }
              }
              await api("/api/cart", {
                method: "POST",
                body: JSON.stringify({ menuItemId: item.id, quantity: 1, tableToken }),
              });
              await refresh();
              router.push(qrToken ? `/q/${qrToken}/cart` : "/customer/cart");
            }}
          >
            {t("item.addToCart")} • {formatMoney(item.price, "Br")}
          </Button>
        </div>
      </div>
    </div>
  );
}
