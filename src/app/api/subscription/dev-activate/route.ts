import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isStripeConfigured } from "@/lib/stripe";

/**
 * Local/test-only helper so the Pro Host experience can be verified without
 * Stripe keys. It is strictly unavailable in production builds and whenever
 * Stripe is configured (checkout is the only path then).
 */
export async function POST(request: Request) {
  // This shortcut is exclusively for local development. Never enable it in a
  // deployed build, even if an environment flag is accidentally set.
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Test billing is unavailable in production." }, { status: 404 });
  }
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  if (isStripeConfigured()) {
    return NextResponse.json(
      { error: "Use Stripe Checkout to upgrade in this environment." },
      { status: 403 },
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as { interval?: string; cancel?: boolean };
    const interval = body.interval === "annual" ? "annual" : "monthly";
    const periodDays = interval === "annual" ? 365 : 30;

    if (body.cancel) {
      const subscription = await prisma.subscription.update({
        where: { userId: session.id },
        data: { cancelAtPeriodEnd: true },
      });
      return NextResponse.json({
        subscription,
        message: "Your membership will end at the close of the current billing period.",
      });
    }

    const subscription = await prisma.subscription.upsert({
      where: { userId: session.id },
      create: {
        userId: session.id,
        interval,
        status: "ACTIVE",
        currentPeriodEnd: new Date(Date.now() + periodDays * 86400000),
      },
      update: {
        interval,
        status: "ACTIVE",
        currentPeriodEnd: new Date(Date.now() + periodDays * 86400000),
        cancelAtPeriodEnd: false,
      },
    });

    return NextResponse.json({
      subscription,
      testMode: true,
      message: "Pro Host enabled in local test mode. No payment was charged.",
    });
  } catch (error) {
    console.error("Unable to activate test membership:", error);
    return NextResponse.json({ error: "Unable to update membership" }, { status: 500 });
  }
}
