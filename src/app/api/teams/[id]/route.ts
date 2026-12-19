import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { parseJsonRecord } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { getTeamAccess, getTeamStats, teamMemberInclude } from "@/lib/teams";
import { teamSchema } from "@/lib/validations";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { id } = await context.params;
  const team = await prisma.team.findUnique({
    where: { id },
    include: {
      captain: { select: { id: true, name: true, avatarUrl: true } },
      members: { include: teamMemberInclude, orderBy: { createdAt: "asc" } },
    },
  });
  if (!team) return NextResponse.json({ error: "Team not found" }, { status: 404 });

  const { membership, isManager } = await getTeamAccess(id, session.id);
  const now = new Date();
  const [upcomingGames, stats] = await Promise.all([
    prisma.game.findMany({
      where: {
        OR: [{ teamAId: id }, { teamBId: id }],
        dateTime: { gte: now },
        status: { in: ["OPEN", "FULL", "IN_PROGRESS"] },
      },
      include: {
        teamA: { select: { id: true, name: true } },
        teamB: { select: { id: true, name: true } },
        _count: { select: { participants: true } },
      },
      orderBy: { dateTime: "asc" },
      take: 12,
    }),
    getTeamStats(id),
  ]);

  return NextResponse.json({
    team: {
      id: team.id,
      name: team.name,
      sport: team.sport,
      description: team.description,
      logoUrl: team.logoUrl,
      createdAt: team.createdAt.toISOString(),
      captain: team.captain,
      members: team.members.map((member) => ({
        id: member.id,
        userId: member.userId,
        role: member.role,
        status: member.status,
        name: member.user.name,
        avatarUrl: member.user.avatarUrl,
        city: member.user.city,
        state: member.user.state,
        skillLevels: parseJsonRecord(member.user.skillLevels),
      })),
    },
    upcomingGames: upcomingGames.map((game) => ({
      ...game,
      dateTime: game.dateTime.toISOString(),
    })),
    stats,
    membership: membership
      ? { id: membership.id, role: membership.role, status: membership.status }
      : null,
    isManager,
  });
}

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { id } = await context.params;
  const access = await getTeamAccess(id, session.id);
  if (!access.team) return NextResponse.json({ error: "Team not found" }, { status: 404 });
  if (!access.isManager) {
    return NextResponse.json({ error: "Only Pro team captains can edit the team" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = teamSchema.partial().safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }
    const team = await prisma.team.update({
      where: { id },
      data: {
        ...(parsed.data.name ? { name: parsed.data.name } : {}),
        ...(parsed.data.sport ? { sport: parsed.data.sport } : {}),
        ...(parsed.data.description !== undefined ? { description: parsed.data.description || null } : {}),
        ...(parsed.data.logoUrl !== undefined ? { logoUrl: parsed.data.logoUrl || null } : {}),
      },
    });
    return NextResponse.json({ team });
  } catch (error) {
    console.error("Unable to update team:", error);
    return NextResponse.json({ error: "Unable to update team" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { id } = await context.params;
  const access = await getTeamAccess(id, session.id);
  if (!access.team) return NextResponse.json({ error: "Team not found" }, { status: 404 });
  if (!access.isCaptain) {
    return NextResponse.json({ error: "Only the team captain can disband the team" }, { status: 403 });
  }

  await prisma.team.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
