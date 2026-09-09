"use client";

import { AppHeader } from "@/components/layout/AppShell";
import { DishCard } from "@/components/customer/Cards";
import { Button } from "@/components/ui/Button";
import { EmptyState, Skeleton } from "@/components/ui/Primitives";
import { api } from "@/lib/api";
import { useApp, useQuery } from "@/lib/store";
import { useToast } from "@/components/ui/Toast";
import type { MenuItem } from "@/lib/types";
import Link from "next/link";

export default function FavoritesPage() {
  const { t, refresh } = useApp();
  const toast = useToast();
  const { data: menu, reload, loading } = useQuery<MenuItem[]>("/api/menu");
  const liked = (menu ?? []).filter((item) => item.liked);

  return (
    <>
      <div className="-mx-4 -mt-4 mb-4 lg:-mx-6 lg:mb-6">
        <AppHeader title={t("favorites.title")} backHref="/customer" />
      </div>
      {loading && !menu ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="aspect-[4/3]" />
          ))}
        </div>
      ) : liked.length === 0 ? (
        <EmptyState
          title={t("favorites.empty")}
          body={t("favorites.emptyBody")}
          action={
            <Link href="/customer">
              <Button>{t("cart.exploreCta")}</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {liked.map((item) => (
            <DishCard
              key={item.id}
              item={item}
              hotelName={item.hotelName ?? ""}
              likes={item.likes}
              href={`/customer/items/${item.id}`}
              onLike={async () => {
                await api(`/api/menu/${item.id}/like`, { method: "POST" });
                await reload();
              }}
              onAdd={async () => {
                await api("/api/cart", { method: "POST", body: JSON.stringify({ menuItemId: item.id, quantity: 1 }) });
                await refresh();
                toast(t("item.addToCart"));
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}
