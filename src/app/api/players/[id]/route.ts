import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getUserStats, parseJsonList, parseJsonRecord } from "@/lib/api";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { id } = await context.params;
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      avatarUrl: true,
      bio: true,
      city: true,
      state: true,
      favoriteSports: true,
      skillLevels: true,
      profileVisibility: true,
      isSuspended: true,
      createdAt: true,
      subscription: { select: { status: true } },
    },
  });

  if (!user || user.isSuspended) {
    return NextResponse.json({ error: "Player not found" }, { status: 404 });
  }

  const blocked = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: id, blockedId: session.id },
        { blockerId: session.id, blockedId: id },
      ],
    },
  });
  if (blocked) {
    return NextResponse.json({ error: "Player unavailable" }, { status: 403 });
  }

  const friendship = await prisma.friendship.findFirst({
    where: {
      OR: [
        { requesterId: session.id, addresseeId: id },
        { requesterId: id, addresseeId: session.id },
      ],
    },
  });

  const isSelf = id === session.id;
  const isFriend = friendship?.status === "ACCEPTED";
  if (user.profileVisibility === "PRIVATE" && !isSelf) {
    return NextResponse.json({ error: "This profile is private" }, { status: 403 });
  }
  if (user.profileVisibility === "FRIENDS" && !isSelf && !isFriend) {
    return NextResponse.json({ error: "This profile is visible to friends only" }, { status: 403 });
  }

  const stats = await getUserStats(id);

  return NextResponse.json({
    player: {
      id: user.id,
      name: user.name,
      avatarUrl: user.avatarUrl || null,
      bio: user.bio,
      city: user.city,
      state: user.state,
      favoriteSports: parseJsonList(user.favoriteSports),
      skillLevels: parseJsonRecord(user.skillLevels),
      isProHost: user.subscription?.status === "ACTIVE",
      joinedAt: user.createdAt,
    },
    stats,
    friendship: friendship ? { id: friendship.id, status: friendship.status, requesterId: friendship.requesterId } : null,
    isSelf,
  });
}
