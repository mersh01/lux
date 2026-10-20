"use client";

import Link from "next/link";
import { AccountProfile } from "@/components/account/AccountProfile";
import { useApp } from "@/lib/store";

export default function ProfilePage() {
  const { cartCount, t } = useApp();
  return (
    <AccountProfile
      extras={
        <p className="mt-4 flex flex-wrap gap-4 text-sm">
          <Link href="/customer/cart" className="font-semibold text-primary">
            {t("nav.cart")}: {cartCount}
          </Link>
          <Link href="/customer/favorites" className="font-semibold text-primary">
            {t("nav.favorites")}
          </Link>
          <Link href="/customer/orders" className="font-semibold text-primary">
            {t("nav.orders")}
          </Link>
        </p>
      }
    />
  );
}
