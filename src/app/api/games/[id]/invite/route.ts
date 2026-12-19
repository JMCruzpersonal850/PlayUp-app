import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { notifyUser } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { gameInviteSchema } from "@/lib/validations";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { id } = await context.params;
  const game = await prisma.game.findUnique({
    where: { id },
    select: { id: true, title: true, hostId: true, status: true, maxPlayers: true },
  });
  if (!game) return NextResponse.json({ error: "Game not found" }, { status: 404 });

  const membership = await prisma.gameParticipant.findUnique({
    where: { gameId_userId: { gameId: id, userId: session.id } },
  });
  if (!membership) {
    return NextResponse.json({ error: "Join the game before inviting friends" }, { status: 403 });
  }
  if (["CANCELLED", "COMPLETED"].includes(game.status)) {
    return NextResponse.json({ error: "This game is closed" }, { status: 400 });
  }

  try {
    const parsed = gameInviteSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid invite request" }, { status: 400 });
    }
    const body = parsed.data;
    const userIds = [...new Set([...(body.userIds ?? []), ...(body.userId ? [body.userId] : [])])];
    const emails = [
      ...new Set(
        [...(body.emails ?? []), ...(body.email ? [body.email] : [])]
          .map((email) => email.trim().toLowerCase())
          .filter(Boolean),
      ),
    ];

    if (userIds.length === 0 && emails.length === 0) {
      return NextResponse.json({ error: "Choose at least one friend to invite" }, { status: 400 });
    }

    const inviteeIds = new Set<string>();

    if (userIds.length > 0) {
      const users = await prisma.user.findMany({
        where: { id: { in: userIds }, isSuspended: false },
        select: { id: true },
      });
      for (const user of users) inviteeIds.add(user.id);
    }

    for (const email of emails) {
      const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
      if (existing) inviteeIds.add(existing.id);
    }
    inviteeIds.delete(session.id);
    inviteeIds.delete(game.hostId);

    const blocked = await prisma.block.findMany({
      where: {
        OR: [
          { blockerId: { in: [...inviteeIds, session.id] } },
          { blockedId: { in: [...inviteeIds, session.id] } },
        ],
      },
      select: { blockerId: true, blockedId: true },
    });
    for (const block of blocked) {
      if (block.blockerId === session.id) inviteeIds.delete(block.blockedId);
      if (block.blockedId === session.id) inviteeIds.delete(block.blockerId);
    }

    const results: Array<{ userId: string; status: string }> = [];
    for (const inviteeId of inviteeIds) {
      const existingParticipant = await prisma.gameParticipant.findUnique({
        where: { gameId_userId: { gameId: id, userId: inviteeId } },
      });
      if (existingParticipant) {
        results.push({ userId: inviteeId, status: "ALREADY_IN_GAME" });
        continue;
      }

      const existingInvite = await prisma.gameInvite.findUnique({
        where: { gameId_inviteeId: { gameId: id, inviteeId } },
      });
      if (existingInvite?.status === "PENDING") {
        results.push({ userId: inviteeId, status: "ALREADY_INVITED" });
        continue;
      }

      if (existingInvite) {
        await prisma.gameInvite.update({
          where: { id: existingInvite.id },
          data: { status: "PENDING", inviterId: session.id, respondedAt: null },
        });
      } else {
        await prisma.gameInvite.create({
          data: { gameId: id, inviterId: session.id, inviteeId },
        });
      }

      await notifyUser(inviteeId, {
        type: "GAME_INVITE",
        title: `${session.name} invited you to ${game.title}`,
        body: "Open the invite to join the roster. If the game is full you'll join the waiting list.",
        link: `/games/${id}`,
      });
      results.push({ userId: inviteeId, status: "INVITED" });
    }

    return NextResponse.json({ invites: results });
  } catch (error) {
    console.error("Unable to invite players:", error);
    return NextResponse.json({ error: "Unable to send invites" }, { status: 500 });
  }
}
