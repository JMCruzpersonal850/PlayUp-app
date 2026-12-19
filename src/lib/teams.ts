import { prisma } from "./prisma";

export const teamMemberInclude = {
  user: {
    select: { id: true, name: true, avatarUrl: true, city: true, state: true, skillLevels: true },
  },
} as const;

export async function getTeamAccess(teamId: string, userId: string) {
  const [team, membership, user] = await Promise.all([
    prisma.team.findUnique({ where: { id: teamId } }),
    prisma.teamMember.findUnique({
      where: { teamId_userId: { teamId, userId } },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      include: { subscription: true },
    }),
  ]);

  const isCaptain = membership?.role === "CAPTAIN" || team?.captainId === userId;
  const isActiveMember = membership?.status === "ACTIVE";
  const isManager = Boolean(
    user && isActiveMember && (isCaptain || membership?.role === "CO_CAPTAIN") && isActiveProLite(user),
  );

  return { team, membership, user, isCaptain, isManager, isActiveMember };
}

function isActiveProLite(user: { role?: string; subscription?: { status: string; currentPeriodEnd?: Date | null } | null }) {
  if (user.role === "ADMIN") return true;
  const sub = user.subscription;
  if (!sub || !["ACTIVE", "TRIALING"].includes(sub.status)) return false;
  if (sub.currentPeriodEnd && sub.currentPeriodEnd.getTime() < Date.now()) return false;
  return true;
}

export async function getTeamStats(teamId: string) {
  const games = await prisma.game.findMany({
    where: {
      status: "COMPLETED",
      OR: [{ teamAId: teamId }, { teamBId: teamId }],
    },
    select: {
      id: true,
      title: true,
      sport: true,
      dateTime: true,
      parkName: true,
      teamAId: true,
      teamBId: true,
      scoreA: true,
      scoreB: true,
      winningSide: true,
      teamA: { select: { id: true, name: true } },
      teamB: { select: { id: true, name: true } },
    },
    orderBy: { dateTime: "desc" },
  });

  let wins = 0;
  let losses = 0;
  let draws = 0;
  for (const game of games) {
    if (!game.teamAId || !game.teamBId) continue;
    if (game.winningSide === "DRAW") {
      draws += 1;
      continue;
    }
    const side = game.teamAId === teamId ? "A" : "B";
    if (game.winningSide === side) wins += 1;
    else if (game.winningSide) losses += 1;
  }

  return {
    played: games.length,
    wins,
    losses,
    draws,
    recentGames: games.map((game) => ({
      ...game,
      dateTime: game.dateTime.toISOString(),
    })),
  };
}
