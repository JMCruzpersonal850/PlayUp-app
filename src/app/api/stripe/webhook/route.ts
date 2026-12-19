import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  applyStripeSubscription,
  stripeRequest,
  verifyStripeWebhook,
  type StripeSubscription,
} from "@/lib/stripe";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const event = verifyStripeWebhook(rawBody, request.headers.get("stripe-signature"));
  if (!event) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const subscription = event.data.object as unknown as StripeSubscription;
        if (event.type === "customer.subscription.deleted") {
          subscription.status = "canceled";
        }
        await applyStripeSubscription(subscription);
        break;
      }
      case "checkout.session.completed": {
        const session = event.data.object as {
          customer?: string;
          subscription?: string;
          metadata?: { userId?: string };
        };
        if (session.subscription) {
          const fetched = await stripeRequest<StripeSubscription>(
            `/subscriptions/${session.subscription}`,
            { method: "GET" },
          );
          if (fetched.ok) {
            fetched.data.metadata = {
              ...(fetched.data.metadata ?? {}),
              ...(session.metadata?.userId ? { userId: session.metadata.userId } : {}),
            };
            await applyStripeSubscription(fetched.data);
          }
        }
        break;
      }
      case "invoice.payment_failed": {
        const invoice = event.data.object as { subscription?: string };
        if (invoice.subscription) {
          await prisma.subscription.updateMany({
            where: { stripeSubscriptionId: invoice.subscription },
            data: { status: "PAST_DUE" },
          });
        }
        break;
      }
      default:
        break;
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Stripe webhook handling failed:", error);
    return NextResponse.json({ error: "Webhook handler failed" }, { status: 500 });
  }
}
