import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getGameById, serializeGame } from "@/lib/games";
import { prisma } from "@/lib/prisma";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const game = await getGameById(id);

  if (!game) {
    return NextResponse.json({ error: "Game not found" }, { status: 404 });
  }

  return NextResponse.json({ game: serializeGame(game) });
}

export async function DELETE(_request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { id } = await context.params;
  const game = await prisma.game.findUnique({
    where: { id },
    select: { id: true, hostId: true },
  });

  if (!game) {
    return NextResponse.json({ error: "Game not found" }, { status: 404 });
  }

  if (game.hostId !== session.id) {
    return NextResponse.json(
      { error: "Only the host can cancel this game" },
      { status: 403 },
    );
  }

  try {
    await prisma.game.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Unable to delete game:", error);
    return NextResponse.json({ error: "Unable to cancel game" }, { status: 500 });
  }
}
