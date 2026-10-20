import { catchRoute, requireSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hotelActor } from "@/lib/hotelActor";
import { parseFeatures, stringifyFeatures, ALL_FEATURES, CORE_FEATURES, type Feature } from "@/lib/features";
import { isAssignmentMode } from "@/lib/fulfillment";
import type { NextRequest } from "next/server";

/**
 * GET: Get current feature configuration for a hotel
 * PATCH: Update enabled features and/or assignment mode
 */

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession(["hotel_owner", "hotel_staff", "admin"]);
    const url = new URL(request.url);
    const hotelIdParam = url.searchParams.get("hotelId");

    let hotelId: string | null;
    if (session.role === "admin" && hotelIdParam) {
      hotelId = hotelIdParam;
    } else {
      const actor = await hotelActor(["hotel_owner", "hotel_staff", "admin"]);
      hotelId = actor.assignedHotelId;
    }
    if (!hotelId) return Response.json({ error: "No hotel" }, { status: 404 });

    const hotel = await prisma.hotel.findUnique({
      where: { id: hotelId },
      select: { enabledFeatures: true, assignmentMode: true },
    });
    if (!hotel) return Response.json({ error: "Hotel not found" }, { status: 404 });

    return Response.json({
      enabledFeatures: parseFeatures(hotel.enabledFeatures),
      assignmentMode: hotel.assignmentMode || "both",
      allFeatures: ALL_FEATURES,
      coreFeatures: CORE_FEATURES,
    });
  } catch (error) {
    return catchRoute(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await requireSession(["hotel_owner", "admin"]);
    const body = (await request.json()) as {
      hotelId?: string;
      enabledFeatures?: string[];
      assignmentMode?: string;
    };

    let hotelId: string | null;
    if (session.role === "admin" && body.hotelId) {
      hotelId = body.hotelId;
    } else {
      const actor = await hotelActor(["hotel_owner", "admin"]);
      hotelId = actor.assignedHotelId;
    }
    if (!hotelId) return Response.json({ error: "No hotel" }, { status: 404 });

    const data: Record<string, unknown> = {};

    // Sidebar / module list is admin-only. Owners may still change assignment mode.
    if (body.enabledFeatures) {
      if (session.role !== "admin") {
        return Response.json({ error: "features.adminOnly" }, { status: 403 });
      }
      const valid = body.enabledFeatures.filter((f): f is Feature =>
        (ALL_FEATURES as readonly string[]).includes(f),
      );
      data.enabledFeatures = stringifyFeatures(valid);
    }

    if (body.assignmentMode !== undefined) {
      if (!isAssignmentMode(body.assignmentMode)) {
        return Response.json({ error: "Invalid assignment mode" }, { status: 400 });
      }
      data.assignmentMode = body.assignmentMode;
    }

    if (Object.keys(data).length === 0) {
      return Response.json({ error: "Nothing to update" }, { status: 400 });
    }

    const hotel = await prisma.hotel.update({
      where: { id: hotelId },
      data,
      select: { enabledFeatures: true, assignmentMode: true },
    });

    return Response.json({
      enabledFeatures: parseFeatures(hotel.enabledFeatures),
      assignmentMode: hotel.assignmentMode,
    });
  } catch (error) {
    return catchRoute(error);
  }
}
