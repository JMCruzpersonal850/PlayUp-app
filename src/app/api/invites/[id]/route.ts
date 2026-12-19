import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { notifyUser } from "@/lib/notify";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { id } = await context.params;
  const invite = await prisma.gameInvite.findUnique({
    where: { id },
    include: {
      game: { select: { id: true, title: true, hostId: true, status: true, maxPlayers: true, dateTime: true } },
    },
  });
  if (!invite || invite.inviteeId !== session.id) {
    return NextResponse.json({ error: "Invite not found" }, { status: 404 });
  }
  if (invite.status !== "PENDING") {
    return NextResponse.json({ error: "This invite was already answered" }, { status: 400 });
  }

  try {
    const body = (await request.json()) as { action?: string };

    if (body.action === "DECLINE") {
      await prisma.gameInvite.update({
        where: { id },
        data: { status: "DECLINED", respondedAt: new Date() },
      });
      await notifyUser(invite.inviterId, {
        type: "GAME_INVITE_DECLINED",
        title: `${session.name} declined your invite to ${invite.game.title}`,
        link: `/games/${invite.game.id}`,
        email: false,
      });
      return NextResponse.json({ success: true, status: "DECLINED" });
    }

    if (body.action !== "ACCEPT") {
      return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
    }

    if (!["OPEN", "FULL"].includes(invite.game.status)) {
      return NextResponse.json({ error: "This game is no longer open" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.gameParticipant.findUnique({
        where: { gameId_userId: { gameId: invite.game.id, userId: session.id } },
      });
      if (existing) return { already: true, waitlisted: existing.status === "WAITLISTED" };

      const joinedCount = await tx.gameParticipant.count({
        where: { gameId: invite.game.id, status: "JOINED" },
      });
      const waitlisted = joinedCount >= invite.game.maxPlayers;
      await tx.gameParticipant.create({
        data: {
          gameId: invite.game.id,
          userId: session.id,
          status: waitlisted ? "WAITLISTED" : "JOINED",
        },
      });
      await tx.game.update({
        where: { id: invite.game.id },
        data: {
          status: joinedCount + (waitlisted ? 0 : 1) >= invite.game.maxPlayers ? "FULL" : "OPEN",
        },
      });
      await tx.gameInvite.update({
        where: { id },
        data: { status: "ACCEPTED", respondedAt: new Date() },
      });
      return { already: false, waitlisted };
    });

    await notifyUser(invite.game.hostId, {
      type: "GAME_INVITE_ACCEPTED",
      title: `${session.name} accepted an invite to ${invite.game.title}`,
      body: result.waitlisted
        ? "The game is full, so they joined the waiting list."
        : "They are now on the roster.",
      link: `/games/${invite.game.id}`,
    });

    return NextResponse.json({
      success: true,
      status: result.waitlisted ? "WAITLISTED" : "JOINED",
      gameId: invite.game.id,
    });
  } catch (error) {
    console.error("Unable to answer game invite:", error);
    return NextResponse.json({ error: "Unable to answer invite" }, { status: 500 });
  }
}
