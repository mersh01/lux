import { NextResponse } from "next/server";
import { fulfillPaidOrders } from "@/lib/fulfillPayment";
import { appOrigin, verifyChapa } from "@/lib/payment";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const txRef = searchParams.get("tx_ref") || searchParams.get("trx_ref") || searchParams.get("pay");
  const origin = appOrigin(request);
  if (!txRef) {
    return NextResponse.redirect(`${origin}/customer/orders`);
  }
  const verified = await verifyChapa(txRef);
  if (verified.ok) await fulfillPaidOrders(txRef);
  return NextResponse.redirect(`${origin}/customer/orders?pay=${encodeURIComponent(txRef)}`);
}
