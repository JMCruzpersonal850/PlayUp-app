import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/api";
import { writeAudit } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { user: admin, error } = await requireAdminUser();
  if (error) return error;

  const { id } = await context.params;
  const existing = await prisma.sport.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Sport not found" }, { status: 404 });

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    if (typeof body.isActive === "boolean") data.isActive = body.isActive;
    if (body.sortOrder !== undefined && Number.isFinite(Number(body.sortOrder))) data.sortOrder = Number(body.sortOrder);
    if (body.defaultMaxPlayers !== undefined) {
      data.defaultMaxPlayers = Math.min(100, Math.max(2, Number(body.defaultMaxPlayers) || 10));
    }
    if (typeof body.icon === "string" && body.icon.trim()) data.icon = body.icon.trim().slice(0, 8);
    if (typeof body.defaultFormat === "string" && body.defaultFormat.trim()) {
      data.defaultFormat = body.defaultFormat.trim();
    }
    if (typeof body.scoringType === "string" && body.scoringType.trim()) {
      data.scoringType = body.scoringType.trim();
    }

    const sport = await prisma.sport.update({ where: { id: existing.id }, data });
    await writeAudit(admin!.id, "SPORT_UPDATED", "Sport", existing.id, { fields: Object.keys(data) });
    return NextResponse.json({ sport });
  } catch (error) {
    console.error("Unable to update sport:", error);
    return NextResponse.json({ error: "Unable to update sport" }, { status: 500 });
  }
}
