import { catchRoute } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelActor } from "@/lib/hotelActor";
import { assertPerm } from "@/lib/permissions";

export async function GET() {
  try {
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    assertPerm(actor, "inventory", "read");
    const hotelId = actor.assignedHotelId;
    if (!hotelId) return Response.json({ error: "No hotel" }, { status: 404 });

    const categories = await prisma.inventoryCategory.findMany({
      where: { hotelId },
      orderBy: { name: "asc" },
    });

    return Response.json(
      categories.map((c) => ({
        id: c.id,
        hotelId: c.hotelId,
        name: c.name,
        nameAm: c.nameAm,
        nameOm: c.nameOm,
      })),
    );
  } catch (error) {
    return catchRoute(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
    assertPerm(actor, "inventory", "create");
    const hotelId = actor.assignedHotelId;
    if (!hotelId) return Response.json({ error: "No hotel" }, { status: 404 });

    const body = (await request.json()) as { name?: string; nameAm?: string; nameOm?: string };
    if (!body.name?.trim()) return Response.json({ error: "Name is required" }, { status: 400 });

    const category = await prisma.inventoryCategory.create({
      data: {
        hotelId,
        name: body.name.trim(),
        nameAm: body.nameAm?.trim() || "",
        nameOm: body.nameOm?.trim() || "",
      },
    });

    return Response.json({
      id: category.id,
      hotelId: category.hotelId,
      name: category.name,
      nameAm: category.nameAm,
      nameOm: category.nameOm,
    });
  } catch (error) {
    return catchRoute(error);
  }
}
