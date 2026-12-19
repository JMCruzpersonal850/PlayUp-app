import { prisma } from "./prisma";

export const gameInclude = {
  host: {
    select: { id: true, name: true, location: true, avatarUrl: true },
  },
  participants: {
    include: {
      user: {
        select: {
          id: true,
          name: true,
          avatarUrl: true,
          city: true,
          state: true,
          skillLevels: true,
        },
      },
    },
    orderBy: { joinedAt: "asc" as const },
  },
  teamA: { select: { id: true, name: true } },
  teamB: { select: { id: true, name: true } },
  invites: { select: { inviteeId: true, status: true } },
  _count: {
    select: { participants: true },
  },
};

export type GameFilters = {
  sport?: string;
  location?: string;
  q?: string;
  parkId?: string;
  skillLevel?: string;
  format?: string;
  date?: string;
  timeOfDay?: string;
  available?: string;
  age?: string;
  maxDistance?: string;
  lat?: string;
  lng?: string;
};

function haversineMiles(lat1: number, lng1: number, lat2: number, lng2: number) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const earthRadiusMiles = 3958.8;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadiusMiles * Math.asin(Math.sqrt(a));
}

export function gameDistanceMiles(
  game: { latitude: number | null; longitude: number | null },
  origin?: { lat: number; lng: number } | null,
) {
  if (!origin || game.latitude == null || game.longitude == null) return null;
  return Math.round(haversineMiles(origin.lat, origin.lng, game.latitude, game.longitude) * 10) / 10;
}

export async function getGames(filters?: GameFilters) {
  const now = new Date();
  const where: {
    dateTime?: { gte?: Date; lt?: Date };
    sport?: string;
    parkId?: string;
    skillLevel?: string;
    format?: string;
    isPrivate?: boolean;
    status?: { in: string[] };
    location?: { contains: string };
    OR?: Array<{
      title?: { contains: string };
      description?: { contains: string };
      location?: { contains: string };
      parkName?: { contains: string };
    }>;
  } = {
    dateTime: { gte: now },
    isPrivate: false,
    status: { in: ["OPEN", "FULL"] },
  };

  if (filters?.sport) where.sport = filters.sport;
  if (filters?.parkId) where.parkId = filters.parkId;
  if (filters?.skillLevel) where.skillLevel = filters.skillLevel;
  if (filters?.format) where.format = filters.format;
  if (filters?.location) where.location = { contains: filters.location };
  if (filters?.q) {
    where.OR = [
      { title: { contains: filters.q } },
      { description: { contains: filters.q } },
      { location: { contains: filters.q } },
      { parkName: { contains: filters.q } },
    ];
  }

  if (filters?.date) {
    const [year, month, day] = filters.date.split("-").map(Number);
    if (year && month && day) {
      // Treat the selected calendar day as US Central Time (UTC-6/-5).
      const start = new Date(Date.UTC(year, month - 1, day, 5, 0, 0));
      const end = new Date(Date.UTC(year, month - 1, day + 1, 5, 0, 0));
      where.dateTime = { gte: start > now ? start : now, lt: end };
    }
  }

  const games = await prisma.game.findMany({
    where,
    include: gameInclude,
    orderBy: { dateTime: "asc" },
  });

  const origin =
    filters?.lat && filters?.lng
      ? { lat: Number(filters.lat), lng: Number(filters.lng) }
      : null;
  const maxDistance = filters?.maxDistance ? Number(filters.maxDistance) : null;

  return games.filter((game) => {
    if (filters?.available === "true" && getOpenSpots(game) === 0) return false;
    if (filters?.age) {
      const age = Number(filters.age);
      if (Number.isFinite(age) && (age < game.ageMin || age > game.ageMax)) return false;
    }
    if (filters?.timeOfDay) {
      const centralHour = Number(
        new Intl.DateTimeFormat("en-US", {
          timeZone: "America/Chicago",
          hour: "numeric",
          hour12: false,
        }).format(game.dateTime),
      );
      if (filters.timeOfDay === "morning" && !(centralHour >= 5 && centralHour < 12)) return false;
      if (filters.timeOfDay === "afternoon" && !(centralHour >= 12 && centralHour < 17)) return false;
      if (filters.timeOfDay === "evening" && !(centralHour >= 17 || centralHour < 5)) return false;
    }
    if (origin && maxDistance && Number.isFinite(maxDistance)) {
      const distance = gameDistanceMiles(game, origin);
      if (distance != null && distance > maxDistance) return false;
    }
    return true;
  });
}

export async function getGameById(id: string) {
  return prisma.game.findUnique({
    where: { id },
    include: gameInclude,
  });
}

export async function getUpcomingGamesForPark(parkId: string) {
  return prisma.game.findMany({
    where: {
      parkId,
      isPrivate: false,
      status: { in: ["OPEN", "FULL"] },
      dateTime: { gte: new Date() },
    },
    include: gameInclude,
    orderBy: { dateTime: "asc" },
    take: 12,
  });
}

export function getJoinedParticipants<T extends { status: string }>(participants: T[]) {
  return participants.filter((participant) => participant.status === "JOINED");
}

export function getWaitlistedParticipants<T extends { status: string }>(participants: T[]) {
  return participants.filter((participant) => participant.status === "WAITLISTED");
}

export function getOpenSpots(game: {
  maxPlayers: number;
  participants: Array<{ status: string }>;
}) {
  const joinedCount = getJoinedParticipants(game.participants).length;
  return Math.max(game.maxPlayers - joinedCount, 0);
}

function toIso(value: unknown) {
  return value instanceof Date ? value.toISOString() : value;
}

export function serializeGame<
  T extends {
    dateTime: Date;
    participants: Array<{ joinedAt: Date; updatedAt: Date; checkedInAt: Date | null }>;
  },
>(game: T) {
  return {
    ...game,
    dateTime: game.dateTime.toISOString(),
    createdAt: toIso("createdAt" in game ? game.createdAt : undefined),
    updatedAt: toIso("updatedAt" in game ? game.updatedAt : undefined),
    recurringUntil: toIso("recurringUntil" in game ? game.recurringUntil : undefined) ?? null,
    completedAt: toIso("completedAt" in game ? game.completedAt : undefined) ?? null,
    cancelledAt: toIso("cancelledAt" in game ? game.cancelledAt : undefined) ?? null,
    resultsPublishedAt:
      toIso("resultsPublishedAt" in game ? game.resultsPublishedAt : undefined) ?? null,
    participants: game.participants.map((participant) => ({
      ...participant,
      joinedAt: toIso(participant.joinedAt),
      updatedAt: toIso(participant.updatedAt),
      checkedInAt: toIso(participant.checkedInAt) ?? null,
    })),
  };
}

/** Syncs the OPEN/FULL status with roster capacity for non-private, active games. */
export async function syncGameCapacity(gameId: string) {
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    select: { id: true, maxPlayers: true, status: true },
  });
  if (!game) return;
  if (!["OPEN", "FULL"].includes(game.status)) return;

  const joinedCount = await prisma.gameParticipant.count({
    where: { gameId, status: "JOINED" },
  });
  const nextStatus = joinedCount >= game.maxPlayers ? "FULL" : "OPEN";
  if (nextStatus !== game.status) {
    await prisma.game.update({ where: { id: gameId }, data: { status: nextStatus } });
  }
}

/** Promotes the earliest waitlisted player when a spot opens. Returns the promoted row. */
export async function promoteFromWaitlist(gameId: string) {
  const game = await prisma.game.findUnique({
    where: { id: gameId },
    include: TheGameForPromotion(),
  });
  if (!game) return null;
  if (!["OPEN", "FULL"].includes(game.status)) return null;

  const joined = game.participants.filter((p) => p.status === "JOINED").length;
  if (joined >= game.maxPlayers) return null;

  const next = game.participants
    .filter((p) => p.status === "WAITLISTED")
    .sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime())[0];
  if (!next) return null;

  const promoted = await prisma.gameParticipant.update({
    where: { id: next.id },
    data: { status: "JOINED" },
    include: { user: { select: { id: true, name: true } } },
  });

  await prisma.notification.create({
    data: {
      userId: promoted.userId,
      type: "WAITLIST_PROMOTED",
      title: `You're in: ${game.title}`,
      body: `A spot opened up, so you've been moved off the waiting list for ${game.title}.`,
      link: `/games/${game.id}`,
    },
  });

  await syncGameCapacity(gameId);
  return promoted;
}

// Small helper kept as a function so the include shape is easy to reuse.
function TheGameForPromotion() {
  return {
    participants: {
      orderBy: { joinedAt: "asc" as const },
    },
  } as const;
}
