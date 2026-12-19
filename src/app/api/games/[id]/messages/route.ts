import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { chatMessageSchema } from "@/lib/validations";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ id: string }> };

async function getMembership(gameId: string, userId: string) {
  const participant = await prisma.gameParticipant.findUnique({
    where: { gameId_userId: { gameId, userId } },
    select: { id: true, status: true },
  });
  return participant?.status === "JOINED" ? participant : null;
}

export async function GET(_request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { id } = await context.params;
  const membership = await getMembership(id, session.id);
  if (!membership) {
    return NextResponse.json({ error: "Join this game to view its chat" }, { status: 403 });
  }

  const game = await prisma.game.findUnique({ where: { id }, select: { id: true } });
  if (!game) return NextResponse.json({ error: "Game not found" }, { status: 404 });

  await prisma.gameParticipant.update({
    where: { id: membership.id },
    data: { chatReadAt: new Date() },
  });

  const messages = await prisma.gameMessage.findMany({
    where: { gameId: id },
    include: { user: { select: { id: true, name: true, avatarUrl: true } } },
    orderBy: { createdAt: "asc" },
    take: 100,
  });

  return NextResponse.json({
    messages: messages.map((message) => ({
      ...message,
      createdAt: message.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const limit = rateLimit(clientKey(request, "game-chat"), 30, 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSeconds);

  const { id } = await context.params;
  const membership = await getMembership(id, session.id);
  if (!membership) {
    return NextResponse.json({ error: "Join this game to chat" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = chatMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid message" },
        { status: 400 },
      );
    }

    const game = await prisma.game.findUnique({ where: { id }, select: { status: true } });
    if (!game) return NextResponse.json({ error: "Game not found" }, { status: 404 });
    if (game.status === "CANCELLED") {
      return NextResponse.json({ error: "This game was cancelled" }, { status: 400 });
    }

    const message = await prisma.gameMessage.create({
      data: { gameId: id, userId: session.id, body: parsed.data.body },
      include: { user: { select: { id: true, name: true, avatarUrl: true } } },
    });
    await prisma.gameParticipant.update({
      where: { id: membership.id },
      data: { chatReadAt: new Date() },
    });

    return NextResponse.json(
      { message: { ...message, createdAt: message.createdAt.toISOString() } },
      { status: 201 },
    );
  } catch (error) {
    console.error("Unable to send game message:", error);
    return NextResponse.json({ error: "Unable to send message" }, { status: 500 });
  }
}
