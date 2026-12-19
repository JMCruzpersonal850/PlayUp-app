import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStripeSecretKey, isStripeConfigured, stripeRequest } from "@/lib/stripe";

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  if (!isStripeConfigured() || !getStripeSecretKey()) {
    return NextResponse.json({ error: "Billing is not configured yet." }, { status: 503 });
  }

  const subscription = await prisma.subscription.findUnique({ where: { userId: session.id } });
  if (!subscription?.stripeCustomerId) {
    return NextResponse.json({ error: "No billing account found yet. Choose a plan first." }, { status: 400 });
  }

  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ??
    process.env.APP_URL?.replace(/\/$/, "") ??
    new URL(request.url).origin;

  const portal = await stripeRequest<{ url: string }>("/billing_portal/sessions", {
    form: {
      customer: subscription.stripeCustomerId,
      return_url: `${origin}/pro`,
    },
  });

  if (!portal.ok) return NextResponse.json({ error: portal.error }, { status: 502 });
  return NextResponse.json({ url: portal.data.url });
}
