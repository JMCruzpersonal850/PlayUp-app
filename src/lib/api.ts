import { NextResponse } from "next/server";
import { getSessionUser, type SessionUser } from "./auth";
import { prisma } from "./prisma";

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function jsonUnauthorized() {
  return jsonError("Authentication required", 401);
}

export async function getApiUser() {
  return getSessionUser();
}

export type FullUser = NonNullable<Awaited<ReturnType<typeof getFullUser>>>;

export async function getFullUser(id?: string | null) {
  if (!id) return null;
  return prisma.user.findUnique({
    where: { id },
    include: { subscription: true },
  });
}

/** Returns the signed-in user's DB record, or null when signed out/suspended. */
export async function requireActiveUser() {
  const session = await getSessionUser();
  if (!session) return null;
  const user = await getFullUser(session.id);
  if (!user || user.isSuspended) return null;
  return user;
}

export async function getSessionFullUser() {
  const session = await getSessionUser();
  if (!session) return null;
  return getFullUser(session.id);
}

export function isActivePro(
  user: {
    role?: string | null;
    subscription?: {
      status: string;
      currentPeriodEnd: Date | null;
    } | null;
  } | null
  | undefined,
) {
  if (!user) return false;
  if (user.role === "ADMIN") return true;
  const subscription = user.subscription;
  if (!subscription) return false;
  if (!["ACTIVE", "TRIALING"].includes(subscription.status)) return false;
  if (subscription.currentPeriodEnd && subscription.currentPeriodEnd.getTime() < Date.now()) {
    return false;
  }
  return true;
}

export function isAdmin(user: { role?: string | null } | null | undefined) {
  return user?.role === "ADMIN";
}

export async function requireProUser() {
  const user = await requireActiveUser();
  if (!user) return { user: null, error: jsonUnauthorized() };
  if (!isActivePro(user)) {
    return {
      user,
      error: jsonError(
        "PlayUp Pro is required to host and manage games. Upgrade on the Pro page.",
        403,
      ),
    };
  }
  return { user, error: null };
}

export async function requireAdminUser() {
  const user = await requireActiveUser();
  if (!user) return { user: null, error: jsonUnauthorized() };
  if (user.role !== "ADMIN") return { user, error: jsonError("Admin access required", 403) };
  return { user, error: null };
}

export async function requireAdultUser() {
  const user = await requireActiveUser();
  if (!user) return { user: null, error: jsonUnauthorized() };
  if (!user.dateOfBirth) {
    return {
      user,
      error: jsonError("Add your date of birth in onboarding before joining or hosting games.", 403),
    };
  }
  if (ageFromDob(user.dateOfBirth) < 18) {
    return { user, error: jsonError("PlayUp is currently for adults 18 and older.", 403) };
  }
  return { user, error: null };
}

export function ageFromDob(dob: Date, now = new Date()) {
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  return age;
}

export function parseJsonList(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

export function parseJsonRecord(value: string | null | undefined): Record<string, string> {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return Object.fromEntries(
        Object.entries(parsed as Record<string, unknown>).filter(
          (entry): entry is [string, string] => typeof entry[1] === "string",
        ),
      );
    }
  } catch {
    // ignore malformed
  }
  return {};
}

export function publicUser(user: {
  id: string;
  name: string;
  email?: string;
}) {
  const { id, name, email } = user;
  return { id, name, ...(email ? { email } : {}) };
}

export type ApiUser = SessionUser;

type AccountLike = {
  favoriteSports?: string;
  skillLevels?: string;
  [key: string]: unknown;
};

/** Shape of a user record that is safe to send to the browser. */
export function serializeAccount<T extends AccountLike>(user: T) {
  const { passwordHash, ...rest } = user as T & { passwordHash?: string };
  void passwordHash;
  const favoriteSports = parseJsonList(user.favoriteSports ?? "[]");
  const skillLevels = parseJsonRecord(user.skillLevels ?? "{}");
  return { ...rest, favoriteSports, skillLevels, hasPassword: Boolean(passwordHash) };
}

export async function getUserStats(userId: string) {
  const [gamesPlayed, gamesHosted, wins, losses, recent] = await Promise.all([
    prisma.gameParticipant.count({
      where: { userId, status: "JOINED", attendance: "PRESENT", game: { status: "COMPLETED" } },
    }),
    prisma.game.count({ where: { hostId: userId, status: "COMPLETED" } }),
    prisma.gameParticipant.count({
      where: {
        userId,
        status: "JOINED",
        attendance: "PRESENT",
        OR: [
          { team: "A", game: { status: "COMPLETED", winningSide: "A" } },
          { team: "B", game: { status: "COMPLETED", winningSide: "B" } },
        ],
      },
    }),
    prisma.gameParticipant.count({
      where: {
        userId,
        status: "JOINED",
        attendance: "PRESENT",
        OR: [
          { team: "A", game: { status: "COMPLETED", winningSide: "B" } },
          { team: "B", game: { status: "COMPLETED", winningSide: "A" } },
        ],
      },
    }),
    prisma.gameParticipant.findMany({
      where: { userId, status: "JOINED", attendance: "PRESENT", game: { status: "COMPLETED" } },
      include: {
        game: {
          select: {
            id: true,
            title: true,
            sport: true,
            dateTime: true,
            parkName: true,
            winningSide: true,
            scoreA: true,
            scoreB: true,
            status: true,
          },
        },
      },
      orderBy: { game: { dateTime: "desc" } },
      take: 10,
    }),
  ]);

  const attendance = await prisma.gameParticipant.groupBy({
    by: ["attendance"],
    where: { userId, status: "JOINED", game: { status: "COMPLETED" } },
    _count: { _all: true },
  });

  const attendanceCounts = Object.fromEntries(
    attendance.map((row) => [row.attendance, row._count._all]),
  ) as Record<string, number>;

  return {
    gamesPlayed,
    gamesHosted,
    wins,
    losses,
    attended: attendanceCounts.PRESENT ?? 0,
    absent: attendanceCounts.ABSENT ?? 0,
    recentGames: recent.map((row) => ({
      ...row.game,
      dateTime: row.game.dateTime.toISOString(),
      team: row.team,
      attendance: row.attendance,
    })),
  };
}
