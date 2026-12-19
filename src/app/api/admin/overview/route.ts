import { NextResponse } from "next/server";
import { requireAdminUser } from "@/lib/api";
import { parseList, parseRecord } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const { error } = await requireAdminUser();
  if (error) return error;

  const [
    userCount,
    proCount,
    gameCount,
    upcomingCount,
    completedCount,
    parkCount,
    teamCount,
    postCount,
    openReports,
    users,
    games,
    reports,
    auditLogs,
    subscriptions,
    parks,
    sports,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.subscription.count({ where: { status: { in: ["ACTIVE", "TRIALING"] } } }),
    prisma.game.count(),
    prisma.game.count({ where: { dateTime: { gte: new Date() }, status: { in: ["OPEN", "FULL"] } } }),
    prisma.game.count({ where: { status: "COMPLETED" } }),
    prisma.park.count(),
    prisma.team.count(),
    prisma.communityPost.count(),
    prisma.report.count({ where: { status: "OPEN" } }),
    prisma.user.findMany({
      include: { subscription: true, _count: { select: { hostedGames: true, participants: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.game.findMany({
      include: {
        host: { select: { id: true, name: true } },
        _count: { select: { participants: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
    prisma.report.findMany({
      include: { reporter: { select: { id: true, name: true } }, resolvedBy: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.auditLog.findMany({
      include: { actor: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
    prisma.subscription.findMany({
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { updatedAt: "desc" },
      take: 100,
    }),
    prisma.park.findMany({ orderBy: { name: "asc" } }),
    prisma.sport.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);

  return NextResponse.json({
    stats: {
      users: userCount,
      proMembers: proCount,
      games: gameCount,
      upcomingGames: upcomingCount,
      completedGames: completedCount,
      parks: parkCount,
      teams: teamCount,
      posts: postCount,
      openReports,
    },
    users: users.map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isSuspended: user.isSuspended,
      suspendedReason: user.suspendedReason,
      onboardingCompleted: user.onboardingCompleted,
      city: user.city,
      state: user.state,
      createdAt: user.createdAt.toISOString(),
      hostedCount: user._count.hostedGames,
      joinedCount: user._count.participants,
      subscription: user.subscription
        ? {
            status: user.subscription.status,
            interval: user.subscription.interval,
            currentPeriodEnd: user.subscription.currentPeriodEnd?.toISOString() ?? null,
            cancelAtPeriodEnd: user.subscription.cancelAtPeriodEnd,
          }
        : null,
    })),
    games: games.map((game) => ({
      id: game.id,
      title: game.title,
      sport: game.sport,
      status: game.status,
      dateTime: game.dateTime.toISOString(),
      parkName: game.parkName,
      host: game.host,
      maxPlayers: game.maxPlayers,
      participantCount: game._count.participants,
      isPrivate: game.isPrivate,
    })),
    reports: reports.map((report) => ({
      ...report,
      createdAt: report.createdAt.toISOString(),
      resolvedAt: report.resolvedAt?.toISOString() ?? null,
    })),
    auditLogs: auditLogs.map((log) => ({
      ...log,
      createdAt: log.createdAt.toISOString(),
    })),
    subscriptions: subscriptions.map((subscription) => ({
      ...subscription,
      createdAt: subscription.createdAt.toISOString(),
      updatedAt: subscription.updatedAt.toISOString(),
      currentPeriodEnd: subscription.currentPeriodEnd?.toISOString() ?? null,
    })),
    parks: parks.map((park) => ({
      id: park.id,
      slug: park.slug,
      name: park.name,
      city: park.city,
      state: park.state,
      address: park.address,
      latitude: park.latitude,
      longitude: park.longitude,
      photoUrl: park.photoUrl,
      parkingInfo: park.parkingInfo,
      hours: park.hours,
      description: park.description,
      amenities: parseList(park.amenities),
      sports: parseList(park.sports),
      isActive: park.isActive,
    })),
    sports: sports.map((sport) => ({
      id: sport.id,
      slug: sport.slug,
      name: sport.name,
      icon: sport.icon,
      defaultMaxPlayers: sport.defaultMaxPlayers,
      defaultFormat: sport.defaultFormat,
      scoringType: sport.scoringType,
      isActive: sport.isActive,
      sortOrder: sport.sortOrder,
    })),
  });
}
