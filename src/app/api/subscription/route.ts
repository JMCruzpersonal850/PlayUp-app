import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { isActivePro } from "@/lib/api";
import { getPlanDisplay, isStripeConfigured } from "@/lib/stripe";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    include: { subscription: true },
  });
  if (!user) return NextResponse.json({ error: "Account not found" }, { status: 404 });

  return NextResponse.json({
    isPro: isActivePro(user),
    role: user.role,
    stripeConfigured: isStripeConfigured(),
    devBillingAllowed:
      process.env.NODE_ENV !== "production" || process.env.PLAYUP_ALLOW_DEV_BILLING === "true",
    plans: getPlanDisplay(),
    subscription: user.subscription
      ? {
          status: user.subscription.status,
          interval: user.subscription.interval,
          currentPeriodEnd: user.subscription.currentPeriodEnd?.toISOString() ?? null,
          cancelAtPeriodEnd: user.subscription.cancelAtPeriodEnd,
        }
      : null,
  });
}
