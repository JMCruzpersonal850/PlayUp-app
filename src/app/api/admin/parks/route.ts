import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/api";
import { writeAudit } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { SPORTS } from "@/lib/constants";

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export async function POST(request: Request) {
  const { user: admin, error } = await requireAdminUser();
  if (error) return error;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const name = String(body.name ?? "").trim();
    const city = String(body.city ?? "").trim();
    const state = String(body.state ?? "").trim();
    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    if (name.length < 2) return NextResponse.json({ error: "Park name is required" }, { status: 400 });
    if (!city || !state) return NextResponse.json({ error: "City and state are required" }, { status: 400 });
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return NextResponse.json({ error: "Valid latitude and longitude are required" }, { status: 400 });
    }

    const sports = Array.isArray(body.sports)
      ? body.sports.filter((sport): sport is string => typeof sport === "string" && (SPORTS as readonly string[]).includes(sport))
      : [];
    const amenities = Array.isArray(body.amenities)
      ? body.amenities.filter((item): item is string => typeof item === "string").slice(0, 30)
      : [];

    let id = slugify(name);
    let attempt = 1;
    while (await prisma.park.findFirst({ where: { OR: [{ id }, { slug: id }] }, select: { id: true } })) {
      attempt += 1;
      id = `${slugify(name)}-${attempt}`;
    }

    const park = await prisma.park.create({
      data: {
        id,
        slug: id,
        name,
        city,
        state,
        country: String(body.country ?? "US").trim() || "US",
        latitude,
        longitude,
        address: String(body.address ?? `${name}, ${city}, ${state}`).trim(),
        description: String(body.description ?? "").trim() || null,
        photoUrl: String(body.photoUrl ?? "").trim() || null,
        parkingInfo: String(body.parkingInfo ?? "").trim() || null,
        hours: String(body.hours ?? "").trim() || null,
        amenities: JSON.stringify(amenities),
        sports: JSON.stringify(sports),
        isActive: body.isActive !== false,
      },
    });

    await writeAudit(admin!.id, "PARK_CREATED", "Park", park.id, { name: park.name, city: park.city });
    return NextResponse.json({ park: { ...park, amenities, sports } }, { status: 201 });
  } catch (error) {
    console.error("Unable to create park:", error);
    return NextResponse.json({ error: "Unable to create park" }, { status: 500 });
  }
}
