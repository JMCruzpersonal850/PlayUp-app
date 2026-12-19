import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { notifyUser } from "@/lib/notify";
import { prisma } from "@/lib/prisma";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { id } = await context.params;
  const friendship = await prisma.friendship.findUnique({ where: { id } });
  if (!friendship) return NextResponse.json({ error: "Friend request not found" }, { status: 404 });

  try {
    const body = (await request.json()) as { action?: string };

    if (friendship.addresseeId === session.id && friendship.status === "PENDING") {
      if (body.action === "ACCEPT") {
        await prisma.friendship.update({
          where: { id },
          data: { status: "ACCEPTED", respondedAt: new Date() },
        });
        await notifyUser(friendship.requesterId, {
          type: "FRIEND_ACCEPTED",
          title: `${session.name} accepted your friend request`,
          link: `/players/${session.id}`,
          email: false,
        });
        return NextResponse.json({ success: true, status: "ACCEPTED" });
      }
      if (body.action === "DECLINE") {
        await prisma.friendship.update({
          where: { id },
          data: { status: "DECLINED", respondedAt: new Date() },
        });
        return NextResponse.json({ success: true, status: "DECLINED" });
      }
    }

    return NextResponse.json({ error: "This request cannot be updated" }, { status: 400 });
  } catch (error) {
    console.error("Unable to update friend request:", error);
    return NextResponse.json({ error: "Unable to update friend request" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { id } = await context.params;
  const friendship = await prisma.friendship.findUnique({ where: { id } });
  if (!friendship) return NextResponse.json({ error: "Friendship not found" }, { status: 404 });

  const isParticipant =
    friendship.requesterId === session.id || friendship.addresseeId === session.id;
  if (!isParticipant) return NextResponse.json({ error: "Not allowed" }, { status: 403 });

  if (friendship.status === "PENDING" && friendship.requesterId !== session.id) {
    return NextResponse.json({ error: "Use decline for incoming requests" }, { status: 400 });
  }

  await prisma.friendship.delete({ where: { id } });
  return NextResponse.json({ success: true });
}
