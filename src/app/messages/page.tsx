import { redirect } from "next/navigation";
import { MessagesClient, type Conversation, type DmItem } from "@/components/messages-client";
import { PageShell, SectionHeading } from "@/components/ui";
import { requireActiveUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ with?: string }>;
}) {
  const user = await requireActiveUser();
  if (!user) redirect("/login?next=/messages");
  if (!user.onboardingCompleted) redirect("/onboarding");

  const { with: withId } = await searchParams;

  const [messages, activeUser] = await Promise.all([
    prisma.directMessage.findMany({
      where: { OR: [{ senderId: user.id }, { recipientId: user.id }] },
      include: {
        sender: { select: { id: true, name: true, avatarUrl: true } },
        recipient: { select: { id: true, name: true, avatarUrl: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 300,
    }),
    withId && withId !== user.id
      ? prisma.user.findUnique({
          where: { id: withId },
          select: { id: true, name: true, avatarUrl: true, city: true, state: true },
        })
      : Promise.resolve(null),
  ]);

  const map = new Map<string, Conversation>();
  for (const message of messages) {
    const other = message.senderId === user.id ? message.recipient : message.sender;
    if (!map.has(other.id)) {
      map.set(other.id, {
        user: other,
        lastMessage: { body: message.body, createdAt: message.createdAt.toISOString(), fromMe: message.senderId === user.id },
        unreadCount: 0,
      });
    }
    if (message.recipientId === user.id && !message.readAt) map.get(other.id)!.unreadCount += 1;
  }
  if (activeUser && !map.has(activeUser.id)) {
    map.set(activeUser.id, {
      user: { id: activeUser.id, name: activeUser.name, avatarUrl: activeUser.avatarUrl },
      lastMessage: { body: "No messages yet", createdAt: new Date().toISOString(), fromMe: false },
      unreadCount: 0,
    });
  }
  const conversations = [...map.values()].sort((a, b) =>
    b.lastMessage.createdAt.localeCompare(a.lastMessage.createdAt),
  );

  let activeError = "";
  let initialMessages: DmItem[] = [];
  if (activeUser) {
    const blocked = await prisma.block.findFirst({
      where: { OR: [{ blockerId: user.id, blockedId: activeUser.id }, { blockerId: activeUser.id, blockedId: user.id }] },
    });
    if (blocked) {
      activeError = "Messaging is unavailable with this player.";
    } else {
      const rows = await prisma.directMessage.findMany({
        where: {
          OR: [
            { senderId: user.id, recipientId: activeUser.id },
            { senderId: activeUser.id, recipientId: user.id },
          ],
        },
        orderBy: { createdAt: "asc" },
        take: 200,
      });
      initialMessages = rows.map((row) => ({
        id: row.id,
        senderId: row.senderId,
        recipientId: row.recipientId,
        body: row.body,
        createdAt: row.createdAt.toISOString(),
      }));
      await prisma.directMessage.updateMany({
        where: { senderId: activeUser.id, recipientId: user.id, readAt: null },
        data: { readAt: new Date() },
      });
    }
  }

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Messages"
        title="Your conversations"
        description="Private messages with friends and players you've met at the park."
      />
      <MessagesClient
        key={activeUser?.id ?? "none"}
        meId={user.id}
        conversations={conversations}
        activeUser={activeUser}
        initialMessages={initialMessages}
        activeError={activeError}
      />
    </PageShell>
  );
}
