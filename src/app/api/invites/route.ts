import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const invites = await prisma.gameInvite.findMany({
    where: { inviteeId: session.id },
    include: {
      game: {
        select: {
          id: true,
          title: true,
          sport: true,
          parkName: true,
          dateTime: true,
          status: true,
          maxPlayers: true,
          host: { select: { id: true, name: true } },
          _count: { select: { participants: true } },
        },
      },
      inviter: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return NextResponse.json({
    invites: invites.map((invite) => ({
      ...invite,
      createdAt: invite.createdAt.toISOString(),
      respondedAt: invite.respondedAt?.toISOString() ?? null,
      game: { ...invite.game, dateTime: invite.game.dateTime.toISOString() },
    })),
  });
}
