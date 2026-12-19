import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const blocks = await prisma.block.findMany({
    where: { blockerId: session.id },
    include: { blocked: { select: { id: true, name: true, avatarUrl: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    blocks: blocks.map((block) => ({
      id: block.id,
      createdAt: block.createdAt.toISOString(),
      user: block.blocked,
    })),
  });
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  try {
    const body = (await request.json()) as { userId?: string };
    const userId = body.userId?.trim();
    if (!userId || userId === session.id) {
      return NextResponse.json({ error: "Choose a player to block" }, { status: 400 });
    }
    const target = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!target) return NextResponse.json({ error: "Player not found" }, { status: 404 });

    await prisma.$transaction([
      prisma.block.upsert({
        where: { blockerId_blockedId: { blockerId: session.id, blockedId: userId } },
        create: { blockerId: session.id, blockedId: userId },
        update: {},
      }),
      prisma.friendship.deleteMany({
        where: {
          OR: [
            { requesterId: session.id, addresseeId: userId },
            { requesterId: userId, addresseeId: session.id },
          ],
        },
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Unable to block player:", error);
    return NextResponse.json({ error: "Unable to block player" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId");
  if (!userId) return NextResponse.json({ error: "userId is required" }, { status: 400 });

  await prisma.block.deleteMany({ where: { blockerId: session.id, blockedId: userId } });
  return NextResponse.json({ success: true });
}
