import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

/** Normalize Ethiopian / international phone to digits with leading country code when possible. */
export function normalizePhone(raw: string) {
  let digits = raw.replace(/[^\d+]/g, "");
  if (digits.startsWith("+")) digits = digits.slice(1);
  if (digits.startsWith("0") && digits.length === 10) digits = `251${digits.slice(1)}`;
  if (digits.startsWith("9") && digits.length === 9) digits = `251${digits}`;
  return digits;
}

/** Common stored forms for the same Ethiopian mobile number. */
export function phoneLookupVariants(raw: string) {
  const normalized = normalizePhone(raw);
  const variants = new Set<string>([raw.trim(), normalized]);
  if (normalized.startsWith("251") && normalized.length === 12) {
    const local = normalized.slice(3); // 9xxxxxxxx
    variants.add(local);
    variants.add(`0${local}`);
    variants.add(`+${normalized}`);
  }
  return [...variants].filter(Boolean);
}

export function hasChapaEmail(email: string | null | undefined) {
  return Boolean(email && !email.endsWith("@guest.lux") && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
}

export async function findOrCreateBotCustomer(input: { name: string; phone: string }) {
  const phone = normalizePhone(input.phone);
  const name = input.name.trim() || `Guest ${phone}`;
  const variants = phoneLookupVariants(input.phone);

  const existing = await prisma.user.findFirst({
    where: {
      role: "customer",
      OR: variants.map((value) => ({ phone: value })),
    },
    orderBy: { createdAt: "asc" },
  });

  if (existing) {
    const data: { name?: string; phone?: string } = {};
    if (name && (existing.name === "Guest" || !existing.name.trim())) data.name = name;
    // Prefer canonical 251… form so later lookups always hit.
    if (existing.phone !== phone) data.phone = phone;
    if (Object.keys(data).length) {
      return {
        user: await prisma.user.update({ where: { id: existing.id }, data }),
        created: false as const,
        needsEmail: !hasChapaEmail(existing.email),
      };
    }
    return {
      user: existing,
      created: false as const,
      needsEmail: !hasChapaEmail(existing.email),
    };
  }

  const id = randomBytes(6).toString("hex");
  const user = await prisma.user.create({
    data: {
      name,
      email: `tg-${id}@guest.lux`,
      phone,
      password: await bcrypt.hash(randomBytes(24).toString("hex"), 8),
      role: "customer",
      address: "",
    },
  });
  return { user, created: true as const, needsEmail: true as const };
}
