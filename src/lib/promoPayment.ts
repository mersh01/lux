import { prisma } from "./prisma";

/**
 * Resolve a promotion from a Chapa tx_ref.
 * Prefers exact paymentRef match (handles retries: promo-{id}-{suffix}),
 * then falls back to parsing promo-{id}…
 */
export async function findPromoByPaymentRef(txRef: string) {
  const byRef = await prisma.promotion.findFirst({ where: { paymentRef: txRef } });
  if (byRef) return byRef;
  if (!txRef.startsWith("promo-")) return null;
  const rest = txRef.slice("promo-".length);
  const candidateId = rest.split("-")[0]?.trim();
  if (!candidateId) return null;
  return prisma.promotion.findUnique({ where: { id: candidateId } });
}

export async function markPromoPaid(txRef: string) {
  const promo = await findPromoByPaymentRef(txRef);
  if (!promo) return null;
  return prisma.promotion.update({
    where: { id: promo.id },
    data: { paymentStatus: "paid", active: true, paymentRef: txRef },
  });
}

export async function markPromoFailed(txRef: string) {
  const promo = await findPromoByPaymentRef(txRef);
  if (!promo) return null;
  return prisma.promotion.update({
    where: { id: promo.id },
    data: { paymentStatus: "failed", paymentRef: txRef },
  });
}
