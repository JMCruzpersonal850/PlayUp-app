import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "./prisma";

export type BillingInterval = "monthly" | "annual";

export function getTeamPriceConfig() {
  return {
    monthly: process.env.STRIPE_PRICE_MONTHLY?.trim() || "",
    annual: process.env.STRIPE_PRICE_ANNUAL?.trim() || "",
  };
}

export function getStripeSecretKey() {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  return key && key.startsWith("sk_") ? key : undefined;
}

export function isStripeConfigured() {
  const prices = getTeamPriceConfig();
  return Boolean(getStripeSecretKey() && prices.monthly && prices.annual);
}

/**
 * Plan copy is configurable so final pricing is an owner decision. Values are
 * display-only; Stripe Price objects (env vars) are the billing source of truth.
 */
export function getPlanDisplay() {
  return {
    monthlyLabel: process.env.STRIPE_PRICE_MONTHLY_LABEL?.trim() || "Monthly membership",
    annualLabel: process.env.STRIPE_PRICE_ANNUAL_LABEL?.trim() || "Annual membership",
    monthlyAmount: process.env.STRIPE_PRICE_MONTHLY_DISPLAY?.trim() || "",
    annualAmount: process.env.STRIPE_PRICE_ANNUAL_DISPLAY?.trim() || "",
  };
}

export function getPriceId(interval: BillingInterval) {
  const prices = getTeamPriceConfig();
  return interval === "annual" ? prices.annual : prices.monthly;
}

export function intervalFromPriceId(priceId: string | null | undefined): BillingInterval {
  const prices = getTeamPriceConfig();
  if (priceId && prices.annual && priceId === prices.annual) return "annual";
  return "monthly";
}

export async function stripeRequest<T = Record<string, unknown>>(
  path: string,
  options?: { method?: string; form?: Record<string, string>; idempotencyKey?: string },
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const key = getStripeSecretKey();
  if (!key) return { ok: false, error: "Stripe is not configured" };

  const headers: Record<string, string> = {
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/x-www-form-urlencoded",
  };
  if (options?.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey;

  try {
    const response = await fetch(`https://api.stripe.com/v1${path}`, {
      method: options?.method ?? "POST",
      headers,
      body: options?.form ? new URLSearchParams(options.form).toString() : undefined,
      cache: "no-store",
    });
    const data = (await response.json().catch(() => ({}))) as T & {
      error?: { message?: string };
    };
    if (!response.ok) {
      return { ok: false, error: data.error?.message ?? `Stripe error (${response.status})` };
    }
    return { ok: true, data };
  } catch (error) {
    console.error("Stripe request failed:", error);
    return { ok: false, error: "Unable to reach Stripe" };
  }
}

export type StripeSubscription = {
  id: string;
  customer: string;
  status: string;
  cancel_at_period_end?: boolean;
  current_period_end?: number;
  items?: { data?: Array<{ price?: { id?: string } }> };
  metadata?: Record<string, string>;
};

/** Applies a Stripe subscription object to our local Subscription row. */
export async function applyStripeSubscription(subscription: StripeSubscription) {
  const email =
    typeof subscription.metadata?.userId === "string"
      ? undefined
      : subscription.metadata?.userEmail;
  void email;

  let userId = subscription.metadata?.userId;
  const userEmail = subscription.metadata?.userEmail;

  if (!userId) {
    const existing = await prisma.subscription.findUnique({
      where: { stripeSubscriptionId: subscription.id },
      select: { userId: true },
    });
    if (existing) {
      userId = existing.userId;
    } else if (subscription.customer) {
      const byCustomer = await prisma.subscription.findFirst({
        where: { stripeCustomerId: subscription.customer },
        select: { userId: true },
      });
      if (byCustomer) userId = byCustomer.userId;
    }
  }

  if (!userId && userEmail) {
    const user = await prisma.user.findUnique({
      where: { email: userEmail.toLowerCase() },
      select: { id: true },
    });
    userId = user?.id;
  }

  if (!userId) return null;

  const priceId = subscription.items?.data?.[0]?.price?.id ?? null;
  const currentPeriodEnd = subscription.current_period_end
    ? new Date(subscription.current_period_end * 1000)
    : null;

  return prisma.subscription.upsert({
    where: { userId },
    create: {
      userId,
      stripeCustomerId: subscription.customer,
      stripeSubscriptionId: subscription.id,
      priceId,
      interval: intervalFromPriceId(priceId),
      status: subscription.status.toUpperCase(),
      currentPeriodEnd,
      cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end),
    },
    update: {
      stripeCustomerId: subscription.customer,
      stripeSubscriptionId: subscription.id,
      priceId,
      interval: intervalFromPriceId(priceId),
      status: subscription.status.toUpperCase(),
      currentPeriodEnd,
      cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end),
    },
  });
}

/**
 * Verifies a Stripe webhook signature (`Stripe-Signature: t=...,v1=...`) using
 * the raw request body. Returns the parsed event or null.
 */
export function verifyStripeWebhook(rawBody: string, signatureHeader: string | null) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!secret || !signatureHeader) return null;

  const fields = signatureHeader.split(",").map((part) => {
    const separator = part.indexOf("=");
    return separator < 0
      ? null
      : [part.slice(0, separator).trim(), part.slice(separator + 1).trim()] as const;
  }).filter((part): part is readonly [string, string] => Boolean(part));
  const timestamp = fields.find(([key]) => key === "t")?.[1];
  const signatures = fields.filter(([key]) => key === "v1").map(([, value]) => value);
  if (!timestamp || !/^\d+$/.test(timestamp) || signatures.length === 0) return null;

  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) return null;

  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");

  const expectedBuffer = Buffer.from(expected, "hex");
  const validSignature = signatures.some((signature) => {
    if (!/^[a-f\d]{64}$/i.test(signature)) return false;
    const signatureBuffer = Buffer.from(signature, "hex");
    return signatureBuffer.length === expectedBuffer.length && timingSafeEqual(expectedBuffer, signatureBuffer);
  });
  if (!validSignature) return null;

  try {
    return JSON.parse(rawBody) as {
      id: string;
      type: string;
      data: { object: Record<string, unknown> };
    };
  } catch {
    return null;
  }
}
