import { catchRoute, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const session = await requireSession();
    const items = await prisma.notification.findMany({
      where: { userId: session.id },
      orderBy: { createdAt: "desc" },
      take: 40,
    });
    const unread = items.filter((row) => !row.read).length;
    return Response.json({
      unread,
      items: items.map((row) => ({
        id: row.id,
        key: row.key,
        params: JSON.parse(row.params || "{}") as Record<string, string | number>,
        href: row.href,
        kind: row.kind,
        read: row.read,
        createdAt: row.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    return catchRoute(error);
  }
}

export async function PATCH() {
  try {
    const session = await requireSession();
    await prisma.notification.updateMany({ where: { userId: session.id, read: false }, data: { read: true } });
    return Response.json({ ok: true });
  } catch (error) {
    return catchRoute(error);
  }
}
