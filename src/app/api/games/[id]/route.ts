import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isActivePro } from "@/lib/api";
import { getGameById, serializeGame } from "@/lib/games";
import { notifyUsers } from "@/lib/notify";
import { getParkRecord } from "@/lib/parks-server";
import { prisma } from "@/lib/prisma";
import { getSportConfig } from "@/lib/sports";
import { parsePensacolaDateTime } from "@/lib/time";
import { updateGameSchema } from "@/lib/validations";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const game = await getGameById(id);

  if (!game) {
    return NextResponse.json({ error: "Game not found" }, { status: 404 });
  }

  if (game.isPrivate) {
    const session = await getSessionUser();
    if (!session || (session.id !== game.hostId &&
      !game.participants.some((participant) => participant.userId === session.id) &&
      !game.invites.some((invite) => invite.inviteeId === session.id && invite.status === "PENDING"))) {
      return NextResponse.json({ error: "This game is private" }, { status: 404 });
    }
  }

  return NextResponse.json({ game: serializeGame(game) });
}

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { id } = await context.params;
  const game = await prisma.game.findUnique({
    where: { id },
    include: {
      participants: { select: { userId: true, status: true } },
      invites: { select: { status: true } },
    },
  });
  if (!game) return NextResponse.json({ error: "Game not found" }, { status: 404 });

  const host = await prisma.user.findUnique({
    where: { id: session.id },
    include: { subscription: true },
  });
  if (game.hostId !== session.id || !isActivePro(host)) {
    return NextResponse.json({ error: "Only the host can edit this game" }, { status: 403 });
  }
  if (["COMPLETED", "CANCELLED"].includes(game.status)) {
    return NextResponse.json({ error: "Completed or cancelled games cannot be edited" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = updateGameSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const input = parsed.data;
    const data: Record<string, unknown> = {};

    for (const key of [
      "title",
      "description",
      "skillLevel",
      "equipment",
      "rules",
      "parkingInfo",
      "meetingPoint",
      "isPrivate",
      "format",
      "durationMinutes",
      "minPlayers",
      "maxPlayers",
      "ageMin",
      "ageMax",
      "sport",
    ] as const) {
      if (input[key] !== undefined) data[key] = input[key] === "" ? null : input[key];
    }

    if (input.parkId) {
      const park = await getParkRecord(input.parkId);
      if (!park || !park.isActive) {
        return NextResponse.json({ error: "Select an active park" }, { status: 400 });
      }
      data.parkId = park.id;
      data.parkName = park.name;
      data.latitude = park.latitude;
      data.longitude = park.longitude;
      data.address = input.address || park.address || `${park.name}, ${park.city}, ${park.state}`;
      data.location = `${park.city}, ${park.state}`;
    }

    if (input.dateTime) {
      const dateTime = parsePensacolaDateTime(input.dateTime);
      if (!dateTime) return NextResponse.json({ error: "Enter a valid date and time" }, { status: 400 });
      if (dateTime <= new Date()) {
        return NextResponse.json({ error: "Game must be scheduled in the future" }, { status: 400 });
      }
      data.dateTime = dateTime;
    }

    if (input.skillLevel === undefined && input.sport) {
      const config = getSportConfig(input.sport);
      if (input.format && !config.formats.includes(input.format)) {
        data.format = config.formats[0];
      }
    }

    const maxPlayers = (data.maxPlayers as number | undefined) ?? game.maxPlayers;
    const minPlayers = (data.minPlayers as number | undefined) ?? game.minPlayers;
    if (minPlayers > maxPlayers) {
      return NextResponse.json({ error: "Minimum players cannot exceed maximum players" }, { status: 400 });
    }
    const joinedCount = game.participants.filter((p) => p.status === "JOINED").length;
    if (maxPlayers < joinedCount) {
      return NextResponse.json(
        { error: `There are already ${joinedCount} players on the roster` },
        { status: 400 },
      );
    }
    if ((data.isPrivate === true || (data.isPrivate === undefined && game.isPrivate)) && joinedCount > 1) {
      return NextResponse.json({ error: "A game with other players already registered cannot be made private" }, { status: 400 });
    }
    if (data.isPrivate === false && game.isPrivate && game.invites.some((invite) => invite.status === "PENDING")) {
      return NextResponse.json({ error: "Withdraw pending invites before publishing a private game" }, { status: 400 });
    }
    if (["OPEN", "FULL"].includes(game.status)) {
      data.status = joinedCount >= maxPlayers ? "FULL" : "OPEN";
    }

    const updated = await prisma.game.update({
      where: { id },
      data,
      include: {
        host: { select: { id: true, name: true, location: true, avatarUrl: true } },
        participants: { include: { user: { select: { id: true, name: true } } } },
        teamA: { select: { id: true, name: true } },
        teamB: { select: { id: true, name: true } },
        _count: { select: { participants: true } },
      },
    });

    await notifyUsers(
      game.participants.filter((p) => p.userId !== session.id && p.status === "JOINED").map((p) => p.userId),
      {
        type: "GAME_UPDATED",
        title: `Game updated: ${updated.title}`,
        body: "The host changed the details. Open the game to review them.",
        link: `/games/${id}`,
        email: false,
      },
    );

    return NextResponse.json({ game: serializeGame(updated) });
  } catch (error) {
    console.error("Unable to update game:", error);
    return NextResponse.json({ error: "Unable to update game" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const { id } = await context.params;
  const game = await prisma.game.findUnique({
    where: { id },
    select: {
      id: true,
      hostId: true,
      title: true,
      status: true,
      participants: { select: { userId: true } },
    },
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
    if (game.status !== "CANCELLED") {
      await prisma.game.update({
        where: { id },
        data: { status: "CANCELLED", cancelledAt: new Date() },
      });
      await notifyUsers(
        game.participants.map((p) => p.userId).filter((userId) => userId !== session.id),
        {
          type: "GAME_CANCELLED",
          title: `Game cancelled: ${game.title}`,
          body: "The host cancelled this game.",
          link: `/games/${id}`,
        },
      );
    }
    return NextResponse.json({ success: true, cancelled: true });
  } catch (error) {
    console.error("Unable to cancel game:", error);
    return NextResponse.json({ error: "Unable to cancel game" }, { status: 500 });
  }
}
