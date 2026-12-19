import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isActivePro } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { teamSchema } from "@/lib/validations";

export async function GET(request: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const mine = searchParams.get("mine") === "true";
  const sport = searchParams.get("sport") ?? "";

  const teams = await prisma.team.findMany({
    where: {
      ...(sport ? { sport } : {}),
      ...(mine ? { members: { some: { userId: session.id, status: "ACTIVE" } } } : {}),
    },
    include: {
      captain: { select: { id: true, name: true, avatarUrl: true } },
      members: {
        where: { status: "ACTIVE" },
        include: { user: { select: { id: true, name: true, avatarUrl: true } } },
      },
      _count: { select: { members: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 60,
  });

  return NextResponse.json({
    teams: teams.map((team) => ({
      id: team.id,
      name: team.name,
      sport: team.sport,
      description: team.description,
      logoUrl: team.logoUrl,
      captain: team.captain,
      members: team.members.map((member) => ({
        id: member.id,
        userId: member.userId,
        role: member.role,
        name: member.user.name,
        avatarUrl: member.user.avatarUrl,
      })),
      memberCount: team.members.length,
      isMember: team.members.some((member) => member.userId === session.id),
    })),
  });
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    include: { subscription: true },
  });
  if (!user) return NextResponse.json({ error: "Account unavailable" }, { status: 403 });
  if (!isActivePro(user)) {
    return NextResponse.json(
      { error: "PlayUp Pro is required to create and manage teams." },
      { status: 403 },
    );
  }

  try {
    const body = await request.json();
    const parsed = teamSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const team = await prisma.team.create({
      data: {
        name: parsed.data.name,
        sport: parsed.data.sport,
        description: parsed.data.description || null,
        logoUrl: parsed.data.logoUrl || null,
        captainId: session.id,
        members: {
          create: { userId: session.id, role: "CAPTAIN", status: "ACTIVE" },
        },
      },
      include: { captain: { select: { id: true, name: true } } },
    });

    return NextResponse.json({ team }, { status: 201 });
  } catch (error) {
    console.error("Unable to create team:", error);
    return NextResponse.json({ error: "Unable to create team" }, { status: 500 });
  }
}
