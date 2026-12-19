import { prisma } from "./prisma";

type NotificationInput = {
  type: string;
  title: string;
  body?: string | null;
  link?: string | null;
  /** Also email the user when they enabled email notifications and email is configured. */
  email?: boolean;
};

function appUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ??
    process.env.APP_URL?.replace(/\/$/, "") ??
    "http://localhost:3000"
  );
}

async function sendEmail(to: string, subject: string, text: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.NOTIFICATION_EMAIL_FROM ?? "PlayUp <onboarding@resend.dev>";
  if (!apiKey) return false;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, text }),
    });
    if (!response.ok) {
      console.error("Email delivery failed:", response.status, await response.text());
      return false;
    }
    return true;
  } catch (error) {
    console.error("Email delivery error:", error);
    return false;
  }
}

export async function notifyUser(userId: string, input: NotificationInput) {
  try {
    const notification = await prisma.notification.create({
      data: {
        userId,
        type: input.type,
        title: input.title,
        body: input.body ?? null,
        link: input.link ?? null,
      },
    });

    if (input.email !== false) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, notifyEmail: true },
      });
      if (user?.notifyEmail) {
        const url = input.link ? `${appUrl()}${input.link}` : appUrl();
        await sendEmail(
          user.email,
          input.title,
          `${input.body ? `${input.body}\n\n` : ""}Open PlayUp: ${url}`,
        );
      }
    }

    return notification;
  } catch (error) {
    console.error("Unable to create notification:", error);
    return null;
  }
}

export async function notifyUsers(userIds: string[], input: NotificationInput) {
  const unique = [...new Set(userIds)];
  await Promise.all(unique.map((userId) => notifyUser(userId, input)));
}

export async function getUnreadNotificationCount(userId: string) {
  try {
    return await prisma.notification.count({ where: { userId, readAt: null } });
  } catch {
    return 0;
  }
}

export async function getUnreadMessageCount(userId: string) {
  try {
    const [direct, gameMemberships, teamMemberships] = await Promise.all([
      prisma.directMessage.count({ where: { recipientId: userId, readAt: null } }),
      prisma.gameParticipant.findMany({
        where: { userId, status: { in: ["JOINED", "WAITLISTED"] } },
        select: { gameId: true, chatReadAt: true },
      }),
      prisma.teamMember.findMany({
        where: { userId, status: "ACTIVE" },
        select: { teamId: true, chatReadAt: true },
      }),
    ]);

    const gameCounts = await Promise.all(
      gameMemberships.map((membership) =>
        prisma.gameMessage.count({
          where: {
            gameId: membership.gameId,
            userId: { not: userId },
            ...(membership.chatReadAt ? { createdAt: { gt: membership.chatReadAt } } : {}),
          },
        }),
      ),
    );
    const teamCounts = await Promise.all(
      teamMemberships.map((membership) =>
        prisma.teamMessage.count({
          where: {
            teamId: membership.teamId,
            userId: { not: userId },
            ...(membership.chatReadAt ? { createdAt: { gt: membership.chatReadAt } } : {}),
          },
        }),
      ),
    );

    return (
      direct +
      gameCounts.reduce((sum, count) => sum + count, 0) +
      teamCounts.reduce((sum, count) => sum + count, 0)
    );
  } catch {
    return 0;
  }
}
