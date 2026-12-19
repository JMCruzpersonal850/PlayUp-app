import { NextResponse } from "next/server";
import { ageFromDob, getSessionFullUser } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { getGameById, promoteFromWaitlist, serializeGame, syncGameCapacity } from "@/lib/games";
import { notifyUser } from "@/lib/notify";
import { prisma } from "@/lib/prisma";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function POST(_request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { id } = await context.params;
  const game = await getGameById(id);

  if (!game) {
    return NextResponse.json({ error: "Game not found" }, { status: 404 });
  }

  const user = await getSessionFullUser();
  if (!user || user.isSuspended) {
    return NextResponse.json({ error: "Account unavailable" }, { status: 403 });
  }
  if (!user.dateOfBirth || ageFromDob(user.dateOfBirth) < 18) {
    return NextResponse.json(
      { error: "Complete onboarding with your date of birth (18+) before joining games." },
      { status: 403 },
    );
  }
  if (game.hostId === session.id) {
    return NextResponse.json({ error: "You are already hosting this game" }, { status: 400 });
  }
  if (game.status === "CANCELLED" || game.status === "COMPLETED") {
    return NextResponse.json({ error: "This game is no longer open" }, { status: 400 });
  }
  if (game.isPrivate) {
    return NextResponse.json(
      { error: "This game is private. Ask the host for an invite." },
      { status: 403 },
    );
  }
  if (!game.participants.some((participant) => participant.userId === session.id && participant.status === "JOINED") && game.status === "IN_PROGRESS") {
    return NextResponse.json({ error: "Registration is closed because this game has started." }, { status: 400 });
  }
  if (game.dateTime.getTime() < Date.now()) {
    return NextResponse.json({ error: "This game has already started" }, { status: 400 });
  }
  if (user.id) {
    const age = ageFromDob(user.dateOfBirth);
    if (age < game.ageMin || age > game.ageMax) {
      return NextResponse.json(
        { error: `This game is for ages ${game.ageMin}-${game.ageMax}` },
        { status: 400 },
      );
    }
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.gameParticipant.findUnique({
        where: { gameId_userId: { gameId: id, userId: session.id } },
      });
      if (existing) {
        return {
          error:
            existing.status === "WAITLISTED"
              ? "You are already on the waiting list"
              : "You already joined this game",
          status: 400 as const,
        };
      }

      const current = await tx.game.findUnique({
        where: { id },
        select: { maxPlayers: true, status: true },
      });
      if (!current || !["OPEN", "FULL"].includes(current.status)) {
        return { error: "This game is no longer open", status: 400 as const };
      }

      const joinedCount = await tx.gameParticipant.count({
        where: { gameId: id, status: "JOINED" },
      });
      const waitlisted = joinedCount >= current.maxPlayers;

      const participant = await tx.gameParticipant.create({
        data: {
          gameId: id,
          userId: session.id,
          status: waitlisted ? "WAITLISTED" : "JOINED",
        },
      });

      await tx.game.update({
        where: { id },
        data: { status: joinedCount + (waitlisted ? 0 : 1) >= current.maxPlayers ? "FULL" : "OPEN" },
      });

      return { participant, waitlisted, error: null, status: 200 as const };
    });

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    await notifyUser(game.hostId, {
      type: result.waitlisted ? "WAITLIST_JOINED" : "GAME_JOINED",
      title: result.waitlisted
        ? `${user.name} joined the waitlist for ${game.title}`
        : `${user.name} joined ${game.title}`,
      body: result.waitlisted
        ? "They will be promoted automatically if a spot opens."
        : "Your roster just grew. Tap to view the game.",
      link: `/games/${id}`,
    });

    const updated = await getGameById(id);
    return NextResponse.json({
      game: updated ? serializeGame(updated) : null,
      waitlisted: result.waitlisted,
    });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return NextResponse.json({ error: "You already joined this game" }, { status: 400 });
    }
    console.error("Unable to join game:", error);
    return NextResponse.json({ error: "Unable to join game" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { id } = await context.params;
  const game = await getGameById(id);

  if (!game) {
    return NextResponse.json({ error: "Game not found" }, { status: 404 });
  }

  if (game.hostId === session.id) {
    return NextResponse.json(
      { error: "Hosts cannot leave their own game. Cancel it instead." },
      { status: 400 },
    );
  }
  if (game.status === "COMPLETED" || game.status === "CANCELLED") {
    return NextResponse.json({ error: "This game is already closed" }, { status: 400 });
  }

  const participant = game.participants.find(
    (entry) => entry.userId === session.id,
  );

  if (!participant) {
    return NextResponse.json({ error: "You are not in this game" }, { status: 400 });
  }

  const wasJoined = participant.status === "JOINED";

  await prisma.gameParticipant.delete({ where: { id: participant.id } });
  await syncGameCapacity(id);

  let promoted: Awaited<ReturnType<typeof promoteFromWaitlist>> = null;
  if (wasJoined) {
    promoted = await promoteFromWaitlist(id);
    await notifyUser(game.hostId, {
      type: "GAME_LEFT",
      title: `${session.name} left ${game.title}`,
      body: promoted
        ? `${promoted.user.name} was promoted from the waiting list.`
        : "A roster spot opened up.",
      link: `/games/${id}`,
      email: false,
    });
  }

  const updated = await getGameById(id);
  return NextResponse.json({
    game: updated ? serializeGame(updated) : null,
    promoted: promoted ? { userId: promoted.userId, name: promoted.user.name } : null,
  });
}
