import { NextResponse } from "next/server";
import { isActivePro } from "@/lib/api";
import { getSessionUser } from "@/lib/auth";
import { getGameById, serializeGame, syncGameCapacity } from "@/lib/games";
import { notifyUsers } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { getSportConfig } from "@/lib/sports";
import { gameManagementSchema } from "@/lib/validations";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { id } = await context.params;
  const game = await prisma.game.findUnique({
    where: { id },
    include: { participants: { select: { userId: true, status: true, attendance: true } } },
  });
  if (!game) return NextResponse.json({ error: "Game not found" }, { status: 404 });

  const host = await prisma.user.findUnique({
    where: { id: session.id },
    include: { subscription: true },
  });
  if (game.hostId !== session.id || !isActivePro(host)) {
    return NextResponse.json({ error: "Only the host can manage this game" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = gameManagementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const { action, scoreA, scoreB, winningSide } = parsed.data;
    if ((action === "start" || action === "complete" || action === "publish-results") && !["OPEN", "FULL", "IN_PROGRESS", "COMPLETED"].includes(game.status)) {
      return NextResponse.json({ error: "This game cannot transition from its current status" }, { status: 400 });
    }
    if (["complete", "publish-results"].includes(action) && game.participants.some((p) => p.status === "JOINED" && p.attendance === "UNKNOWN")) {
      return NextResponse.json({ error: "Record attendance for every rostered player before completing or publishing results" }, { status: 400 });
    }
    const joinedUserIds = game.participants
      .filter((p) => p.status === "JOINED" && p.attendance !== "ABSENT")
      .map((p) => p.userId)
      .filter((userId) => userId !== session.id);
    const sport = getSportConfig(game.sport);
    let data: Record<string, unknown> = {};
    let notification: { type: string; title: string; body: string } | null = null;

    if (action === "start") {
      if (!["OPEN", "FULL"].includes(game.status)) {
        return NextResponse.json({ error: "Only open or full games can be started" }, { status: 400 });
      }
      data = { status: "IN_PROGRESS" };
      notification = {
        type: "GAME_STARTED",
        title: `Game started: ${game.title}`,
        body: "Check in with the host and head to your court.",
      };
    } else if (action === "complete") {
      if (game.status !== "IN_PROGRESS") {
        return NextResponse.json({ error: "Start the game before completing it" }, { status: 400 });
      }
      if (sport.scored && (scoreA == null || scoreB == null)) {
        return NextResponse.json({ error: "Enter both scores before completing the game" }, { status: 400 });
      }
      let side = winningSide;
      if (!side && scoreA != null && scoreB != null) {
        side = scoreA > scoreB ? "A" : scoreB > scoreA ? "B" : "DRAW";
      }
      data = {
        status: "COMPLETED",
        completedAt: new Date(),
        ...(scoreA != null ? { scoreA } : {}),
        ...(scoreB != null ? { scoreB } : {}),
        ...(side ? { winningSide: side } : {}),
      };
      notification = {
        type: "GAME_COMPLETED",
        title: `Game complete: ${game.title}`,
        body: "Thanks for playing. The host will publish the results.",
      };
    } else if (action === "publish-results") {
      if (game.status !== "COMPLETED") {
        return NextResponse.json({ error: "Complete the game before publishing results" }, { status: 400 });
      }
      const a = scoreA ?? game.scoreA;
      const b = scoreB ?? game.scoreB;
      if (sport.scored && (a == null || b == null)) {
        return NextResponse.json({ error: "Scores are required to publish results" }, { status: 400 });
      }
      let side = winningSide ?? game.winningSide;
      if ((!side || scoreA != null || scoreB != null) && a != null && b != null) {
        side = a > b ? "A" : b > a ? "B" : "DRAW";
      }
      const isCorrection = Boolean(game.resultsPublishedAt);
      data = {
        ...(a != null ? { scoreA: a } : {}),
        ...(b != null ? { scoreB: b } : {}),
        ...(side ? { winningSide: side } : {}),
        resultsPublishedAt: game.resultsPublishedAt ?? new Date(),
      };
      notification = {
        type: "RESULTS_PUBLISHED",
        title: isCorrection
          ? `Results updated: ${game.title}`
          : `Results published: ${game.title}`,
        body:
          a != null && b != null
            ? `Final score ${a}-${b}${side === "DRAW" ? " (draw)" : side ? ` · Team ${side} won` : ""}`
            : "Tap to see how the game finished.",
      };
    } else if (action === "cancel") {
      if (game.status === "COMPLETED") {
        return NextResponse.json({ error: "Completed games cannot be cancelled" }, { status: 400 });
      }
      data = { status: "CANCELLED", cancelledAt: new Date() };
      notification = {
        type: "GAME_CANCELLED",
        title: `Game cancelled: ${game.title}`,
        body: "The host cancelled this game.",
      };
    } else if (action === "reopen") {
      if (game.status !== "COMPLETED") {
        return NextResponse.json({ error: "Only completed games can be reopened for corrections" }, { status: 400 });
      }
      data = { status: "IN_PROGRESS", completedAt: null, resultsPublishedAt: null };
      notification = {
        type: "RESULTS_UPDATED",
        title: `Results under review: ${game.title}`,
        body: "The host reopened this game to correct the score.",
      };
    } else {
      return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
    }

    await prisma.game.update({ where: { id }, data });
    if (["OPEN", "FULL"].includes(game.status) && action !== "start") {
      await syncGameCapacity(id);
    }

    if (notification) {
      await notifyUsers(joinedUserIds, {
        ...notification,
        link: `/games/${id}`,
        email: notification.type === "GAME_CANCELLED" || notification.type === "RESULTS_PUBLISHED",
      });
    }

    const updated = await getGameById(id);
    return NextResponse.json({ game: updated ? serializeGame(updated) : null });
  } catch (error) {
    console.error("Unable to manage game:", error);
    return NextResponse.json({ error: "Unable to update game" }, { status: 500 });
  }
}
