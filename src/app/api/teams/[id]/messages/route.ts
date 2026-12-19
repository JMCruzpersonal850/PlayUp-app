import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getTeamAccess } from "@/lib/teams";
import { chatMessageSchema } from "@/lib/validations";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { id } = await context.params;
  const access = await getTeamAccess(id, session.id);
  if (!access.team) return NextResponse.json({ error: "Team not found" }, { status: 404 });
  if (!access.membership || access.membership.status !== "ACTIVE") {
    return NextResponse.json({ error: "Join this team to view its chat" }, { status: 403 });
  }

  await prisma.teamMember.update({
    where: { id: access.membership.id },
    data: { chatReadAt: new Date() },
  });

  const messages = await prisma.teamMessage.findMany({
    where: { teamId: id },
    include: { user: { select: { id: true, name: true, avatarUrl: true } } },
    orderBy: { createdAt: "asc" },
    take: 100,
  });

  return NextResponse.json({
    messages: messages.map((message) => ({
      ...message,
      createdAt: message.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const limit = rateLimit(clientKey(request, "team-chat"), 30, 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSeconds);

  const { id } = await context.params;
  const access = await getTeamAccess(id, session.id);
  if (!access.team) return NextResponse.json({ error: "Team not found" }, { status: 404 });
  if (!access.membership || access.membership.status !== "ACTIVE") {
    return NextResponse.json({ error: "Join this team to chat" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = chatMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid message" },
        { status: 400 },
      );
    }

    const message = await prisma.teamMessage.create({
      data: { teamId: id, userId: session.id, body: parsed.data.body },
      include: { user: { select: { id: true, name: true, avatarUrl: true } } },
    });

    await prisma.teamMember.update({
      where: { id: access.membership.id },
      data: { chatReadAt: new Date() },
    });

    return NextResponse.json(
      { message: { ...message, createdAt: message.createdAt.toISOString() } },
      { status: 201 },
    );
  } catch (error) {
    console.error("Unable to send team message:", error);
    return NextResponse.json({ error: "Unable to send message" }, { status: 500 });
  }
}
