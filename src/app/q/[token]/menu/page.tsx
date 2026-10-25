"use client";

import { useParams } from "next/navigation";
import RestaurantPage from "@/app/customer/restaurants/[id]/page";

export default function QrMenuPage() {
  const params = useParams<{ token: string }>();
  return <RestaurantPage qrToken={params.token} />;
}
