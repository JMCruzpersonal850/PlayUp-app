import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const messages = await prisma.directMessage.findMany({
    where: { OR: [{ senderId: session.id }, { recipientId: session.id }] },
    include: {
      sender: { select: { id: true, name: true, avatarUrl: true } },
      recipient: { select: { id: true, name: true, avatarUrl: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 300,
  });

  const conversationMap = new Map<
    string,
    {
      user: { id: string; name: string; avatarUrl: string | null };
      lastMessage: { body: string; createdAt: string; fromMe: boolean };
      unreadCount: number;
    }
  >();

  for (const message of messages) {
    const other = message.senderId === session.id ? message.recipient : message.sender;
    if (!conversationMap.has(other.id)) {
      conversationMap.set(other.id, {
        user: other,
        lastMessage: {
          body: message.body,
          createdAt: message.createdAt.toISOString(),
          fromMe: message.senderId === session.id,
        },
        unreadCount: 0,
      });
    }
    if (message.recipientId === session.id && !message.readAt) {
      conversationMap.get(other.id)!.unreadCount += 1;
    }
  }

  return NextResponse.json({
    conversations: [...conversationMap.values()].sort((a, b) =>
      b.lastMessage.createdAt.localeCompare(a.lastMessage.createdAt),
    ),
  });
}
