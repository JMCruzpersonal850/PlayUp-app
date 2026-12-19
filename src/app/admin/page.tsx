import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { AdminClient } from "@/components/admin-client";
import { Badge, PageShell, SectionHeading } from "@/components/ui";
import { requireActiveUser } from "@/lib/api";

export default async function AdminPage() {
  const user = await requireActiveUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "ADMIN") redirect("/home");

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Administration"
        title="Admin dashboard"
        description="Manage players, games, parks, sports, memberships, and moderation reports. Every action is logged."
        action={<Badge tone="blue"><ShieldCheck className="h-3.5 w-3.5" /> Admin access</Badge>}
      />
      <AdminClient meId={user.id} />
    </PageShell>
  );
}
