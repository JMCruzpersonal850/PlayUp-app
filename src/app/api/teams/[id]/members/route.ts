import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { notifyUser } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { getTeamAccess } from "@/lib/teams";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { id } = await context.params;
  const access = await getTeamAccess(id, session.id);
  if (!access.team) return NextResponse.json({ error: "Team not found" }, { status: 404 });

  try {
    const body = (await request.json()) as { userId?: string; email?: string; self?: boolean };

    if (body.self) {
      if (access.membership?.status === "ACTIVE") {
        return NextResponse.json({ error: "You are already on this team" }, { status: 400 });
      }
      if (access.membership) {
        await prisma.teamMember.update({
          where: { id: access.membership.id },
          data: { status: "ACTIVE", role: "MEMBER" },
        });
      } else {
        await prisma.teamMember.create({
          data: { teamId: id, userId: session.id, role: "MEMBER", status: "ACTIVE" },
        });
      }
      await prisma.teamMessage.create({
        data: { teamId: id, userId: session.id, body: `${session.name} joined the team.` },
      });
      await notifyUser(access.team.captainId, {
        type: "TEAM_JOINED",
        title: `${session.name} joined ${access.team.name}`,
        link: `/teams/${id}`,
        email: false,
      });
      return NextResponse.json({ success: true, status: "ACTIVE" });
    }

    if (!access.isManager) {
      return NextResponse.json(
        { error: "Only Pro team captains can invite players" },
        { status: 403 },
      );
    }

    const target = body.userId
      ? await prisma.user.findUnique({ where: { id: body.userId }, select: { id: true, name: true, isSuspended: true } })
      : body.email
        ? await prisma.user.findUnique({ where: { email: body.email.trim().toLowerCase() }, select: { id: true, name: true, isSuspended: true } })
        : null;
    if (!target || target.isSuspended) {
      return NextResponse.json({ error: "Player not found" }, { status: 404 });
    }

    const existing = await prisma.teamMember.findUnique({
      where: { teamId_userId: { teamId: id, userId: target.id } },
    });
    if (existing?.status === "ACTIVE") {
      return NextResponse.json({ error: "Player is already on the team" }, { status: 400 });
    }
    if (existing?.status === "INVITED") {
      return NextResponse.json({ error: "Player already has a pending invite" }, { status: 400 });
    }

    if (existing) {
      await prisma.teamMember.update({
        where: { id: existing.id },
        data: { status: "INVITED", role: "MEMBER", chatReadAt: null },
      });
    } else {
      await prisma.teamMember.create({
        data: { teamId: id, userId: target.id, role: "MEMBER", status: "INVITED" },
      });
    }

    await notifyUser(target.id, {
      type: "TEAM_INVITE",
      title: `${session.name} invited you to ${access.team.name}`,
      body: `${access.team.sport} team`,
      link: `/teams/${id}`,
    });

    return NextResponse.json({ success: true, status: "INVITED" }, { status: 201 });
  } catch (error) {
    console.error("Unable to add team member:", error);
    return NextResponse.json({ error: "Unable to update roster" }, { status: 500 });
  }
}
