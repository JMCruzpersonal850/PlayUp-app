import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/api";
import { writeAudit } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  const { user: admin, error } = await requireAdminUser();
  if (error) return error;

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const name = String(body.name ?? "").trim();
    const slug = String(body.slug ?? name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    if (name.length < 2 || !slug) {
      return NextResponse.json({ error: "Sport name is required" }, { status: 400 });
    }
    const existing = await prisma.sport.findFirst({ where: { OR: [{ name }, { slug }] } });
    if (existing) return NextResponse.json({ error: "That sport already exists" }, { status: 400 });

    const sport = await prisma.sport.create({
      data: {
        name,
        slug,
        icon: String(body.icon ?? "🎯").trim().slice(0, 8) || "🎯",
        minTeamSize: Math.max(1, Number(body.minTeamSize) || 1),
        maxTeamSize: Math.max(1, Number(body.maxTeamSize) || 10),
        defaultMaxPlayers: Math.max(2, Number(body.defaultMaxPlayers) || 10),
        defaultFormat: String(body.defaultFormat ?? "Pickup").trim() || "Pickup",
        scoringType: String(body.scoringType ?? "points").trim() || "points",
        sortOrder: Number(body.sortOrder) || 100,
        isActive: body.isActive !== false,
      },
    });
    await writeAudit(admin!.id, "SPORT_CREATED", "Sport", sport.id, { name: sport.name });
    return NextResponse.json({ sport }, { status: 201 });
  } catch (error) {
    console.error("Unable to create sport:", error);
    return NextResponse.json({ error: "Unable to create sport" }, { status: 500 });
  }
}
