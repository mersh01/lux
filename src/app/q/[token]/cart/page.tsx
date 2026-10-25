"use client";

import { useParams } from "next/navigation";
import CartPage from "@/app/customer/cart/page";

export default function QrCartPage() {
  const params = useParams<{ token: string }>();
  return <CartPage qrToken={params.token} />;
}
