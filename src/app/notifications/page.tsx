import { redirect } from "next/navigation";
import { NotificationsClient, type NotificationItem } from "@/components/notifications-client";
import { PageShell, SectionHeading } from "@/components/ui";
import { requireActiveUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export default async function NotificationsPage() {
  const user = await requireActiveUser();
  if (!user) redirect("/login?next=/notifications");

  const notifications = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <PageShell className="max-w-3xl">
      <SectionHeading
        eyebrow="Inbox"
        title="Your notifications"
        description="Reminders, invites, game changes, waitlist openings, messages, and results."
      />
      <NotificationsClient
        initial={notifications.map<NotificationItem>((item) => ({
          id: item.id,
          type: item.type,
          title: item.title ?? "Notification",
          body: item.body ?? "",
          link: item.link,
          readAt: item.readAt?.toISOString() ?? null,
          createdAt: item.createdAt.toISOString(),
        }))}
      />
    </PageShell>
  );
}
