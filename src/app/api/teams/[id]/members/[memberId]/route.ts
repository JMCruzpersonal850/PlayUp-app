import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { notifyUser } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { getTeamAccess } from "@/lib/teams";

type RouteContext = { params: Promise<{ id: string; memberId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { id, memberId } = await context.params;
  const access = await getTeamAccess(id, session.id);
  if (!access.team) return NextResponse.json({ error: "Team not found" }, { status: 404 });

  const member = await prisma.teamMember.findFirst({ where: { id: memberId, teamId: id } });
  if (!member) return NextResponse.json({ error: "Team member not found" }, { status: 404 });

  try {
    const body = (await request.json()) as { action?: string; role?: string };

    // Invited player answers their own invite.
    if (member.userId === session.id && member.status === "INVITED") {
      if (body.action === "ACCEPT") {
        await prisma.teamMember.update({ where: { id: memberId }, data: { status: "ACTIVE" } });
        await notifyUser(access.team.captainId, {
          type: "TEAM_INVITE_ACCEPTED",
          title: `${session.name} joined ${access.team.name}`,
          link: `/teams/${id}`,
          email: false,
        });
        return NextResponse.json({ success: true, status: "ACTIVE" });
      }
      if (body.action === "DECLINE") {
        await prisma.teamMember.delete({ where: { id: memberId } });
        return NextResponse.json({ success: true, status: "DECLINED" });
      }
    }

    if (!access.isManager) {
      return NextResponse.json({ error: "Only Pro team captains can manage the roster" }, { status: 403 });
    }

    if (body.action === "ROLE" && ["CO_CAPTAIN", "MEMBER"].includes(body.role ?? "")) {
      if (member.role === "CAPTAIN") {
        return NextResponse.json({ error: "The captain role cannot be changed here" }, { status: 400 });
      }
      const updated = await prisma.teamMember.update({
        where: { id: memberId },
        data: { role: body.role },
      });
      return NextResponse.json({ success: true, role: updated.role });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (error) {
    console.error("Unable to update team member:", error);
    return NextResponse.json({ error: "Unable to update roster" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { id, memberId } = await context.params;
  const access = await getTeamAccess(id, session.id);
  if (!access.team) return NextResponse.json({ error: "Team not found" }, { status: 404 });

  const member = await prisma.teamMember.findFirst({ where: { id: memberId, teamId: id } });
  if (!member) return NextResponse.json({ error: "Team member not found" }, { status: 404 });

  const isSelf = member.userId === session.id;
  if (member.role === "CAPTAIN") {
    return NextResponse.json({ error: "The captain cannot leave the team. Disband it instead." }, { status: 400 });
  }
  if (!isSelf && !access.isManager) {
    return NextResponse.json({ error: "Only Pro team captains can remove players" }, { status: 403 });
  }

  await prisma.teamMember.delete({ where: { id: memberId } });
  if (!isSelf) {
    await notifyUser(member.userId, {
      type: "TEAM_REMOVED",
      title: `You were removed from ${access.team.name}`,
      link: "/teams",
      email: false,
    });
  }
  return NextResponse.json({ success: true });
}
