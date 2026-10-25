"use client";

import { useParams } from "next/navigation";
import ItemDetailsPage from "@/app/customer/items/[id]/page";

export default function QrMenuItemPage() {
  const params = useParams<{ token: string }>();
  return <ItemDetailsPage qrToken={params.token} />;
}
