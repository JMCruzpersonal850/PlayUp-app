import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/api";
import { writeAudit } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const { user: admin, error } = await requireAdminUser();
  if (error) return error;

  const { id } = await context.params;
  const game = await prisma.game.findUnique({ where: { id }, select: { id: true, title: true, status: true } });
  if (!game) return NextResponse.json({ error: "Game not found" }, { status: 404 });

  try {
    const body = (await request.json()) as { action?: string };
    if (body.action === "cancel") {
      await prisma.game.update({
        where: { id },
        data: { status: "CANCELLED", cancelledAt: new Date() },
      });
      await writeAudit(admin!.id, "GAME_CANCELLED_BY_ADMIN", "Game", id, { title: game.title });
      return NextResponse.json({ success: true });
    }
    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (error) {
    console.error("Unable to moderate game:", error);
    return NextResponse.json({ error: "Unable to update game" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { user: admin, error } = await requireAdminUser();
  if (error) return error;

  const { id } = await context.params;
  const game = await prisma.game.findUnique({ where: { id }, select: { id: true, title: true } });
  if (!game) return NextResponse.json({ error: "Game not found" }, { status: 404 });

  await prisma.game.delete({ where: { id } });
  await writeAudit(admin!.id, "GAME_DELETED_BY_ADMIN", "Game", id, { title: game.title });
  return NextResponse.json({ success: true });
}
