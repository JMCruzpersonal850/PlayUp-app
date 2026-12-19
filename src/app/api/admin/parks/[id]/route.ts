import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/api";
import { writeAudit } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { SPORTS } from "@/lib/constants";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { user: admin, error } = await requireAdminUser();
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.park.findFirst({ where: { OR: [{ id }, { slug: id }] } });
  if (!existing) return NextResponse.json({ error: "Park not found" }, { status: 404 });

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const data: Record<string, unknown> = {};

    if (typeof body.name === "string" && body.name.trim().length >= 2) data.name = body.name.trim();
    if (typeof body.city === "string" && body.city.trim()) data.city = body.city.trim();
    if (typeof body.state === "string" && body.state.trim()) data.state = body.state.trim();
    if (typeof body.address === "string") data.address = body.address.trim() || null;
    if (typeof body.description === "string") data.description = body.description.trim() || null;
    if (typeof body.photoUrl === "string") data.photoUrl = body.photoUrl.trim() || null;
    if (typeof body.parkingInfo === "string") data.parkingInfo = body.parkingInfo.trim() || null;
    if (typeof body.hours === "string") data.hours = body.hours.trim() || null;
    if (body.latitude !== undefined && Number.isFinite(Number(body.latitude))) data.latitude = Number(body.latitude);
    if (body.longitude !== undefined && Number.isFinite(Number(body.longitude))) data.longitude = Number(body.longitude);
    if (typeof body.isActive === "boolean") data.isActive = body.isActive;
    if (Array.isArray(body.amenities)) {
      data.amenities = JSON.stringify(body.amenities.filter((item): item is string => typeof item === "string"));
    }
    if (Array.isArray(body.sports)) {
      data.sports = JSON.stringify(
        body.sports.filter((sport): sport is string => typeof sport === "string" && (SPORTS as readonly string[]).includes(sport)),
      );
    }
    if (body.sports === "") data.sports = "[]";

    const park = await prisma.park.update({ where: { id: existing.id }, data });
    await writeAudit(admin!.id, "PARK_UPDATED", "Park", existing.id, { fields: Object.keys(data) });
    return NextResponse.json({ park });
  } catch (error) {
    console.error("Unable to update park:", error);
    return NextResponse.json({ error: "Unable to update park" }, { status: 500 });
  }
}
