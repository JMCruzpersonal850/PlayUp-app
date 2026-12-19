import { NextResponse } from "next/server";
import { isActivePro } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { getGameById, promoteFromWaitlist, syncGameCapacity } from "@/lib/games";
import { notifyUser } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { participantUpdateSchema } from "@/lib/validations";

type RouteContext = { params: Promise<{ id: string; participantId: string }> };

async function requireHost(gameId: string) {
  const session = await getSessionUser();
  if (!session) return { error: NextResponse.json({ error: "Authentication required" }, { status: 401 }) };
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    select: { id: true, hostId: true, title: true, status: true },
  });
  if (!game) return { error: NextResponse.json({ error: "Game not found" }, { status: 404 }) };
  const user = await prisma.user.findUnique({
    where: { id: session.id },
    include: { subscription: true },
  });
  if (game.hostId !== session.id || !isActivePro(user)) {
    return { error: NextResponse.json({ error: "Only the host can manage players" }, { status: 403 }) };
  }
  if (!["OPEN", "FULL", "IN_PROGRESS"].includes(game.status)) {
    return { error: NextResponse.json({ error: "Roster management is closed for this game." }, { status: 400 }) };
  }
  return { game, session };
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id, participantId } = await context.params;
  const auth = await requireHost(id);
  if (auth.error) return auth.error;
  const { game } = auth;

  if (game.status === "COMPLETED" || game.status === "CANCELLED") {
    return NextResponse.json({ error: "Roster is closed for this game" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = participantUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const participant = await prisma.gameParticipant.findFirst({
      where: { id: participantId, gameId: id },
      include: { user: { select: { id: true, name: true } } },
    });
    if (!participant) {
      return NextResponse.json({ error: "Player not found on this roster" }, { status: 404 });
    }

    const { action, team, attendance } = parsed.data;

    if (action !== "check-in" && action !== "attendance" && game.status === "IN_PROGRESS") {
      return NextResponse.json({ error: "Roster changes are closed after the game starts" }, { status: 400 });
    }
    if ((action === "check-in" || action === "attendance") && game.status !== "IN_PROGRESS") {
      return NextResponse.json({ error: "Attendance can be recorded while a game is in progress" }, { status: 400 });
    }

    if (action !== "check-in" && action !== "attendance" && game.status === "IN_PROGRESS") {
      return NextResponse.json({ error: "Roster changes are closed after the game starts" }, { status: 400 });
    }
    if ((action === "check-in" || action === "attendance") && game.status !== "IN_PROGRESS") {
      return NextResponse.json({ error: "Attendance can be recorded while a game is in progress" }, { status: 400 });
    }

    if (action === "check-in") {
      if (participant.status !== "JOINED") {
        return NextResponse.json({ error: "Only rostered players can check in" }, { status: 400 });
      }
      const updated = await prisma.gameParticipant.update({
        where: { id: participant.id },
        data: { checkedInAt: new Date(), attendance: "PRESENT" },
      });
      return NextResponse.json({ participant: { ...updated, checkedInAt: updated.checkedInAt?.toISOString() } });
    }

    if (action === "attendance") {
      if (participant.status !== "JOINED") {
        return NextResponse.json({ error: "Only rostered players have attendance" }, { status: 400 });
      }
      const updated = await prisma.gameParticipant.update({
        where: { id: participant.id },
        data: { attendance: attendance ?? "UNKNOWN" },
      });
      return NextResponse.json({ participant: updated });
    }

    if (action === "assign-team") {
      if (participant.status !== "JOINED") {
        return NextResponse.json({ error: "Only rostered players can be assigned to a team" }, { status: 400 });
      }
      const updated = await prisma.gameParticipant.update({
        where: { id: participant.id },
        data: { team: team ?? null },
      });
      return NextResponse.json({ participant: updated });
    }

    if (action === "promote") {
      if (participant.status !== "WAITLISTED") {
        return NextResponse.json({ error: "Player is not on the waiting list" }, { status: 400 });
      }
      const joinedCount = await prisma.gameParticipant.count({
        where: { gameId: id, status: "JOINED" },
      });
      const capacity = await prisma.game.findUnique({ where: { id }, select: { maxPlayers: true } });
      if (capacity && joinedCount >= capacity.maxPlayers) {
        return NextResponse.json({ error: "Roster is full. Remove a player first." }, { status: 400 });
      }
      const updated = await prisma.gameParticipant.update({
        where: { id: participant.id },
        data: { status: "JOINED" },
      });
      await syncGameCapacity(id);
      await notifyUser(participant.userId, {
        type: "WAITLIST_PROMOTED",
        title: `You're in: ${game.title}`,
        body: "The host moved you off the waiting list. You are now on the roster.",
        link: `/games/${id}`,
      });
      return NextResponse.json({ participant: updated });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (error) {
    console.error("Unable to update participant:", error);
    return NextResponse.json({ error: "Unable to update player" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id, participantId } = await context.params;
  const auth = await requireHost(id);
  if (auth.error) return auth.error;
  const { game, session } = auth;

  const participant = await prisma.gameParticipant.findFirst({
    where: { id: participantId, gameId: id },
  });
  if (!participant) {
    return NextResponse.json({ error: "Player not found on this roster" }, { status: 404 });
  }
  if (participant.userId === session.id) {
    return NextResponse.json({ error: "Hosts cannot remove themselves" }, { status: 400 });
  }

  try {
    await prisma.gameParticipant.delete({ where: { id: participant.id } });
    await syncGameCapacity(id);
    let promoted = null;
    if (participant.status === "JOINED") {
      promoted = await promoteFromWaitlist(id);
    }
    await notifyUser(participant.userId, {
      type: "REMOVED_FROM_GAME",
      title: `You were removed from ${game.title}`,
      body: "The host removed you from this game.",
      link: `/games/${id}`,
      email: false,
    });
    const updated = await getGameById(id);
    return NextResponse.json({
      success: true,
      game: updated ? { id: updated.id, status: updated.status } : null,
      promoted: promoted ? { userId: promoted.userId, name: promoted.user.name } : null,
    });
  } catch (error) {
    console.error("Unable to remove participant:", error);
    return NextResponse.json({ error: "Unable to remove player" }, { status: 500 });
  }
}
