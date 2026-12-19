import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getPriceId,
  getStripeSecretKey,
  isStripeConfigured,
  stripeRequest,
} from "@/lib/stripe";

function appUrl(request: Request) {
  return (
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ??
    process.env.APP_URL?.replace(/\/$/, "") ??
    new URL(request.url).origin
  );
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });

  if (!isStripeConfigured() || !getStripeSecretKey()) {
    return NextResponse.json(
      {
        error:
          "Billing is not configured yet. Add STRIPE_SECRET_KEY, STRIPE_PRICE_MONTHLY and STRIPE_PRICE_ANNUAL to enable checkout.",
      },
      { status: 503 },
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as { interval?: string };
    const interval = body.interval === "annual" ? "annual" : "monthly";
    const priceId = getPriceId(interval);
    if (!priceId) {
      return NextResponse.json({ error: "That plan is not configured" }, { status: 503 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.id },
      include: { subscription: true },
    });
    if (!user) return NextResponse.json({ error: "Account not found" }, { status: 404 });

    let customerId = user.subscription?.stripeCustomerId ?? undefined;
    if (!customerId) {
      const customer = await stripeRequest<{ id: string }>("/customers", {
        form: {
          email: user.email,
          name: user.name,
          "metadata[userId]": user.id,
        },
        idempotencyKey: `customer-${user.id}`,
      });
      if (!customer.ok) {
        return NextResponse.json({ error: customer.error }, { status: 502 });
      }
      customerId = customer.data.id;
      await prisma.subscription.upsert({
        where: { userId: user.id },
        create: { userId: user.id, stripeCustomerId: customerId, interval },
        update: { stripeCustomerId: customerId },
      });
    }

    const origin = appUrl(request);
    const checkout = await stripeRequest<{ id: string; url: string }>("/checkout/sessions", {
      form: {
        mode: "subscription",
        customer: customerId,
        client_reference_id: user.id,
        "line_items[0][price]": priceId,
        "line_items[0][quantity]": "1",
        success_url: `${origin}/pro?status=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/pro?status=cancelled`,
        allow_promotion_codes: "true",
        "subscription_data[metadata][userId]": user.id,
        "subscription_data[metadata][userEmail]": user.email,
        "metadata[userId]": user.id,
        "metadata[interval]": interval,
      },
    });

    if (!checkout.ok) {
      return NextResponse.json({ error: checkout.error }, { status: 502 });
    }

    return NextResponse.json({ url: checkout.data.url });
  } catch (error) {
    console.error("Unable to start checkout:", error);
    return NextResponse.json({ error: "Unable to start checkout" }, { status: 500 });
  }
}
