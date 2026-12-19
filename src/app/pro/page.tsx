import { redirect } from "next/navigation";
import { ProClient } from "@/components/pro-client";
import { PageShell, SectionHeading } from "@/components/ui";
import { isActivePro, requireActiveUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { getPlanDisplay, isStripeConfigured } from "@/lib/stripe";

export default async function ProPage() {
  const user = await requireActiveUser();
  if (!user) redirect("/login?next=/pro");
  if (!user.onboardingCompleted) redirect("/onboarding");

  const subscription = await prisma.subscription.findUnique({ where: { userId: user.id } });
  const pro = isActivePro(user);

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Membership"
        title="PlayUp Pro Host"
        description="Free for players, forever. Upgrade when you want to host games and run rosters, teams, waitlists, and game day."
      />
      <ProClient
        isPro={pro}
        stripeConfigured={isStripeConfigured()}
        devBillingAllowed={process.env.NODE_ENV !== "production" || process.env.PLAYUP_ALLOW_DEV_BILLING === "true"}
        plans={getPlanDisplay()}
        subscription={
          subscription
            ? {
                status: subscription.status,
                interval: subscription.interval,
                currentPeriodEnd: subscription.currentPeriodEnd?.toISOString() ?? null,
                cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
              }
            : null
        }
      />
    </PageShell>
  );
}
