"use client";

import { useParams } from "next/navigation";
import CheckoutPage from "@/app/customer/checkout/page";

export default function QrCheckoutPage() {
  const params = useParams<{ token: string }>();
  return <CheckoutPage qrToken={params.token} />;
}
