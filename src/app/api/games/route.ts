import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isActivePro, parseJsonList } from "@/lib/api";
import { getGames, serializeGame } from "@/lib/games";
import { getParkRecord } from "@/lib/parks-server";
import { prisma } from "@/lib/prisma";
import { getSportConfig } from "@/lib/sports";
import { parsePensacolaDateTime } from "@/lib/time";
import { createGameSchema, gameFiltersSchema } from "@/lib/validations";
import { notifyUsers } from "@/lib/notify";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const raw = Object.fromEntries(searchParams.entries());
  const parsed = gameFiltersSchema.safeParse(raw);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid filters" }, { status: 400 });
  }

  const games = await getGames(parsed.data);
  return NextResponse.json({
    games: games.map((game) => serializeGame(game)),
  });
}

function recurringDates(start: Date, rule: string, until: Date | null) {
  if (rule === "NONE" || !until) return [];
  const stepDays = rule === "BIWEEKLY" ? 14 : 7;
  const maxOccurrences = 12;
  const dates: Date[] = [];
  const limit = Math.min(
    until.getTime(),
    start.getTime() + 365 * 24 * 60 * 60 * 1000,
  );
  let cursor = start.getTime() + stepDays * 24 * 60 * 60 * 1000;
  while (cursor <= limit && dates.length < maxOccurrences) {
    dates.push(new Date(cursor));
    cursor += stepDays * 24 * 60 * 60 * 1000;
  }
  return dates;
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  try {
    const host = await prisma.user.findUnique({
      where: { id: session.id },
      include: { subscription: true },
    });
    if (!host || host.isSuspended) {
      return NextResponse.json({ error: "Account unavailable" }, { status: 403 });
    }
    if (!host.dateOfBirth) {
      return NextResponse.json(
        { error: "Complete onboarding (including your date of birth) before hosting." },
        { status: 403 },
      );
    }
    if (!isActivePro(host)) {
      return NextResponse.json(
        { error: "PlayUp Pro is required to host games. Upgrade on the Pro page." },
        { status: 403 },
      );
    }

    const body = await request.json();
    const parsed = createGameSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const park = await getParkRecord(parsed.data.parkId);
    if (!park || !park.isActive) {
      return NextResponse.json({ error: "Select an active park" }, { status: 400 });
    }

    const dateTime = parsePensacolaDateTime(parsed.data.dateTime);
    if (!dateTime) {
      return NextResponse.json({ error: "Enter a valid date and time" }, { status: 400 });
    }
    if (dateTime <= new Date()) {
      return NextResponse.json(
        { error: "Game must be scheduled in the future" },
        { status: 400 },
      );
    }

    const config = getSportConfig(parsed.data.sport);
    const format =
      parsed.data.format && config.formats.includes(parsed.data.format)
        ? parsed.data.format
        : config.formats[0];
    const maxPlayers = parsed.data.maxPlayers;
    const minPlayers = Math.min(parsed.data.minPlayers ?? config.defaultMinPlayers, maxPlayers);
    const ageMin = parsed.data.ageMin ?? 18;
    const ageMax = parsed.data.ageMax ?? 99;
    if (ageMax < ageMin) {
      return NextResponse.json({ error: "Maximum age must be at least the minimum age" }, { status: 400 });
    }

    let recurringUntil: Date | null = null;
    if (parsed.data.recurringRule && parsed.data.recurringRule !== "NONE") {
      if (!parsed.data.recurringUntil) {
        return NextResponse.json({ error: "Choose when the recurring series ends" }, { status: 400 });
      }
      const until = parsePensacolaDateTime(`${parsed.data.recurringUntil}T23:59`);
      if (!until || until <= dateTime) {
        return NextResponse.json(
          { error: "Recurring end date must be after the first game" },
          { status: 400 },
        );
      }
      recurringUntil = until;
    }

    const baseData = {
      title: parsed.data.title,
      description: parsed.data.description || null,
      sport: parsed.data.sport,
      location: `${park.city}, ${park.state}`,
      address: parsed.data.address || park.address || `${park.name}, ${park.city}, ${park.state}`,
      parkId: park.id,
      parkName: park.name,
      placeId: parsed.data.placeId || null,
      latitude: park.latitude,
      longitude: park.longitude,
      durationMinutes: parsed.data.durationMinutes ?? 90,
      maxPlayers,
      minPlayers,
      skillLevel: parsed.data.skillLevel,
      format,
      ageMin,
      ageMax,
      isPrivate: parsed.data.isPrivate ?? false,
      recurringRule: parsed.data.recurringRule ?? "NONE",
      recurringUntil,
      equipment: parsed.data.equipment || null,
      rules: parsed.data.rules || null,
      parkingInfo: parsed.data.parkingInfo || null,
      meetingPoint: parsed.data.meetingPoint || null,
      status: "OPEN" as const,
      hostId: host.id,
    };

    const createData = (when: Date) => ({
      ...baseData,
      dateTime: when,
      participants: { create: { userId: host.id, status: "JOINED" } },
    });

    const game = await prisma.game.create({
      data: createData(dateTime),
      include: {
        host: { select: { id: true, name: true, location: true, avatarUrl: true } },
        participants: {
          include: { user: { select: { id: true, name: true } } },
        },
        teamA: { select: { id: true, name: true } },
        teamB: { select: { id: true, name: true } },
        _count: { select: { participants: true } },
      },
    });

    for (const when of recurringDates(dateTime, baseData.recurringRule, recurringUntil)) {
      await prisma.game.create({ data: createData(when) });
    }

    if (!baseData.isPrivate) {
      // Notify players who listed this sport as a favorite and allow in-app alerts.
      const candidates = await prisma.user.findMany({
        where: {
          id: { not: host.id },
          isSuspended: false,
          notifyInApp: true,
          onboardingCompleted: true,
        },
        select: { id: true, favoriteSports: true },
        take: 200,
      });
      const interested = candidates
        .filter((candidate) => parseJsonList(candidate.favoriteSports).includes(baseData.sport))
        .slice(0, 50)
        .map((candidate) => candidate.id);
      if (interested.length > 0) {
        await notifyUsers(interested, {
          type: "NEW_NEARBY_GAME",
          title: `New ${baseData.sport} game: ${baseData.title}`,
          body: `${park.name} · ${game.dateTime.toISOString()}`,
          link: `/games/${game.id}`,
          email: false,
        });
      }
    }

    return NextResponse.json({ game: serializeGame(game) }, { status: 201 });
  } catch (error) {
    console.error("Unable to create game:", error);
    return NextResponse.json({ error: "Unable to create game" }, { status: 500 });
  }
}
