import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { notifyUser } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { chatMessageSchema } from "@/lib/validations";
import { clientKey, rateLimit, tooManyRequests } from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ userId: string }> };

async function areBlocked(a: string, b: string) {
  const block = await prisma.block.findFirst({
    where: {
      OR: [
        { blockerId: a, blockedId: b },
        { blockerId: b, blockedId: a },
      ],
    },
  });
  return Boolean(block);
}

export async function GET(_request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const { userId } = await context.params;
  if (userId === session.id) {
    return NextResponse.json({ error: "Cannot message yourself" }, { status: 400 });
  }

  const other = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, avatarUrl: true, city: true, state: true, isSuspended: true },
  });
  if (!other || other.isSuspended) {
    return NextResponse.json({ error: "Player not found" }, { status: 404 });
  }
  if (await areBlocked(session.id, userId)) {
    return NextResponse.json({ error: "Messaging is unavailable with this player" }, { status: 403 });
  }
  const friendship = await prisma.friendship.findFirst({
    where: {
      status: "ACCEPTED",
      OR: [
        { requesterId: session.id, addresseeId: userId },
        { requesterId: userId, addresseeId: session.id },
      ],
    },
  });
  if (!friendship) return NextResponse.json({ error: "Add this player as a friend before messaging" }, { status: 403 });

  await prisma.directMessage.updateMany({
    where: { senderId: userId, recipientId: session.id, readAt: null },
    data: { readAt: new Date() },
  });

  const messages = await prisma.directMessage.findMany({
    where: {
      OR: [
        { senderId: session.id, recipientId: userId },
        { senderId: userId, recipientId: session.id },
      ],
    },
    orderBy: { createdAt: "asc" },
    take: 200,
  });

  return NextResponse.json({
    user: other,
    messages: messages.map((message) => ({
      id: message.id,
      senderId: message.senderId,
      recipientId: message.recipientId,
      body: message.body,
      createdAt: message.createdAt.toISOString(),
      readAt: message.readAt?.toISOString() ?? null,
    })),
  });
}

export async function POST(request: Request, context: RouteContext) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const limit = rateLimit(clientKey(request, "direct-message"), 30, 60 * 1000);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSeconds);

  const { userId } = await context.params;
  if (userId === session.id) {
    return NextResponse.json({ error: "Cannot message yourself" }, { status: 400 });
  }

  const other = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, isSuspended: true },
  });
  if (!other || other.isSuspended) {
    return NextResponse.json({ error: "Player not found" }, { status: 404 });
  }
  if (await areBlocked(session.id, userId)) {
    return NextResponse.json({ error: "Messaging is unavailable with this player" }, { status: 403 });
  }
  const friendship = await prisma.friendship.findFirst({
    where: {
      status: "ACCEPTED",
      OR: [
        { requesterId: session.id, addresseeId: userId },
        { requesterId: userId, addresseeId: session.id },
      ],
    },
  });
  if (!friendship) return NextResponse.json({ error: "Add this player as a friend before messaging" }, { status: 403 });

  try {
    const body = await request.json();
    const parsed = chatMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid message" },
        { status: 400 },
      );
    }

    const message = await prisma.directMessage.create({
      data: { senderId: session.id, recipientId: userId, body: parsed.data.body },
    });

    await notifyUser(userId, {
      type: "NEW_MESSAGE",
      title: `New message from ${session.name}`,
      body: parsed.data.body.slice(0, 140),
      link: `/messages?with=${session.id}`,
      email: false,
    });

    return NextResponse.json(
      {
        message: {
          id: message.id,
          senderId: message.senderId,
          recipientId: message.recipientId,
          body: message.body,
          createdAt: message.createdAt.toISOString(),
          readAt: null,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Unable to send direct message:", error);
    return NextResponse.json({ error: "Unable to send message" }, { status: 500 });
  }
}
