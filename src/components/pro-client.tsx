"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, CreditCard, ExternalLink, ShieldCheck, Sparkles } from "lucide-react";
import { Badge, ErrorMessage, HostButton, Notice, PrimaryButton, SecondaryButton } from "@/components/ui";

export type ProPlan = {
  monthlyLabel: string;
  annualLabel: string;
  monthlyAmount: string;
  annualAmount: string;
};

export function ProClient({
  isPro,
  stripeConfigured,
  devBillingAllowed,
  plans,
  subscription,
}: {
  isPro: boolean;
  stripeConfigured: boolean;
  devBillingAllowed: boolean;
  plans: ProPlan;
  subscription: {
    status: string;
    interval: string;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
  } | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function post(url: string, body: unknown, key: string) {
    setBusy(key);
    setError("");
    setNotice("");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        url?: string;
      };
      if (!response.ok) {
        setError(data.error ?? "Unable to update membership");
        return;
      }
      if (data.url) {
        window.location.assign(data.url);
        return;
      }
      setNotice(data.message ?? "Membership updated.");
      router.refresh();
    } catch {
      setError("Unable to update membership. Check your connection.");
    } finally {
      setBusy("");
    }
  }

  async function choose(interval: "monthly" | "annual") {
    if (stripeConfigured) {
      await post("/api/subscription/checkout", { interval }, `checkout-${interval}`);
    } else {
      await post("/api/subscription/dev-activate", { interval }, `dev-${interval}`);
    }
  }

  const proFeatures = [
    "Publish unlimited public and private games",
    "Recurring weekly and bi-weekly sessions up to 12 dates",
    "Automatic waiting list with promotion when spots open",
    "Invite players by link, search, friends, or email",
    "Team creation, rosters, co-captains, and team chat",
    "Game-day check-in, team assignment, attendance, scores",
    "Published results that feed player and team stats",
    "Host management console with reminders and announcements",
  ];

  const plansList = [
    {
      interval: "monthly" as const,
      name: plans.monthlyLabel,
      amount: plans.monthlyAmount,
      cadence: "per month",
      note: "Billed monthly through Stripe. Cancel anytime.",
    },
    {
      interval: "annual" as const,
      name: plans.annualLabel,
      amount: plans.annualAmount,
      cadence: "per year",
      note: "Best value for regular hosts and league organizers.",
      highlight: true,
    },
  ];

  return (
    <div className="space-y-8">
      <ErrorMessage message={error} />
      {notice ? <Notice tone="emerald">{notice}</Notice> : null}

      {isPro && subscription ? (
        <section className="rounded-3xl border border-emerald-200 bg-emerald-50/70 p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <Badge tone="emerald">Pro Host active</Badge>
              <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                You&apos;re hosting with PlayUp Pro
              </h2>
              <p className="mt-2 text-sm text-slate-700">
                Plan: {subscription.interval === "ANNUAL" ? "Annual" : "Monthly"} · status {subscription.status.toLowerCase()}
                {subscription.currentPeriodEnd
                  ? ` · renews ${new Date(subscription.currentPeriodEnd).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}`
                  : ""}
                {subscription.cancelAtPeriodEnd ? " · cancels at period end" : ""}
              </p>
              {subscription.interval === "MONTHLY" || subscription.interval === "ANNUAL" ? null : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <PrimaryButton
                type="button"
                onClick={() => post("/api/subscription/portal", {}, "portal")}
                disabled={Boolean(busy) || !stripeConfigured}
                title={stripeConfigured ? undefined : "Billing portal requires Stripe keys"}
              >
                <CreditCard className="h-4 w-4" /> {busy === "portal" ? "Opening..." : "Manage billing"}
              </PrimaryButton>
              {devBillingAllowed && !stripeConfigured ? (
                <SecondaryButton
                  type="button"
                  onClick={() => {
                    if (window.confirm("End your local test membership?")) {
                      void post("/api/subscription/dev-activate", { cancel: true }, "cancel");
                    }
                  }}
                  disabled={Boolean(busy)}
                >
                  {busy === "cancel" ? "Ending..." : "End test membership"}
                </SecondaryButton>
              ) : null}
            </div>
          </div>
          {!stripeConfigured ? (
            <p className="mt-4 rounded-xl bg-white/70 px-4 py-3 text-xs text-slate-600">
              Stripe keys are not configured here, so &ldquo;Manage billing&rdquo; is disabled. Billing portal, cancellation,
              and invoices need <code>STRIPE_SECRET_KEY</code> and Stripe Customer Portal access.
            </p>
          ) : null}
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/games/new" className="inline-flex items-center justify-center rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600">
              Host a game
            </Link>
            <Link href="/my-games" className="inline-flex items-center justify-center rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Manage my games
            </Link>
            <Link href="/teams" className="inline-flex items-center justify-center rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
              Teams
            </Link>
          </div>
        </section>
      ) : null}

      <section>
        <div className="mb-6 max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {isPro ? "Your Pro Host membership" : "Upgrade to Pro Host"}
          </h2>
          <p className="mt-2 text-slate-600">
            Playing on PlayUp is always free. Pro Host is for organizers who run games, fill rosters, and want the
            administrative tools handled for them.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="grid gap-5 sm:grid-cols-2">
            {plansList.map((plan) => (
              <div
                key={plan.interval}
                className={`relative flex flex-col rounded-3xl border bg-white p-6 shadow-sm ${
                  plan.highlight ? "border-emerald-300 ring-1 ring-emerald-200" : "border-slate-200"
                }`}
              >
                {plan.highlight ? (
                  <span className="absolute -top-3 left-6 rounded-full bg-emerald-500 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-white">
                    Best for regular hosts
                  </span>
                ) : null}
                <p className="text-sm font-semibold uppercase tracking-wide text-emerald-700">{plan.cadence}</p>
                <h3 className="mt-2 text-xl font-bold text-slate-900">{plan.name}</h3>
                <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
                  {plan.amount || (
                    <span className="text-base font-medium text-slate-500">Price configured in Stripe</span>
                  )}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {plan.amount ? "Shown from pricing settings." : "Display amount comes from STRIPE_PRICE_*_DISPLAY."}
                </p>
                <p className="mt-4 flex-1 text-sm leading-6 text-slate-600">{plan.note}</p>
                <HostButton
                  type="button"
                  className="mt-6 w-full"
                  disabled={Boolean(busy) || (isPro && subscription?.interval === plan.interval.toUpperCase())}
                  onClick={() => choose(plan.interval)}
                >
                  {busy === `checkout-${plan.interval}` || busy === `dev-${plan.interval}`
                    ? "Working..."
                    : isPro
                      ? subscription?.interval === plan.interval.toUpperCase()
                        ? "Current plan"
                        : `Switch to ${plan.interval}`
                      : stripeConfigured
                        ? `Continue to secure checkout`
                        : `Activate ${plan.interval} test membership`}
                </HostButton>
              </div>
            ))}
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <Sparkles className="h-5 w-5 text-emerald-600" /> Everything in Pro Host
            </h3>
            <ul className="mt-4 space-y-2.5">
              {proFeatures.map((feature) => (
                <li key={feature} className="flex items-start gap-2 text-sm text-slate-700">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {feature}
                </li>
              ))}
            </ul>
            <p className="mt-5 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              Hosting permissions are enforced on the server for every host action. Free players can always discover,
              join, and play in games.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-semibold text-slate-900">Billing & checkout status</h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Payment processing</dt>
            <dd className="mt-1 text-slate-800">
              {stripeConfigured ? "Stripe Checkout (live keys configured)" : "Not configured on this environment"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Billing portal</dt>
            <dd className="mt-1 text-slate-800">
              {stripeConfigured ? "Available from Manage billing" : "Requires Stripe keys"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Test activation</dt>
            <dd className="mt-1 text-slate-800">
              {devBillingAllowed && !stripeConfigured
                ? "Local-only test activation available (no charge)"
                : "Disabled — real checkout required"}
            </dd>
          </div>
        </dl>
        <p className="mt-4 text-xs leading-5 text-slate-500">
          Prices are never hardcoded: configure monthly and annual prices in Stripe and expose their IDs and display
          labels through environment variables (see DEPLOYMENT.md). Webhooks keep membership status in sync, including
          renewals, failed payments, and cancellations.
        </p>
        <a
          href="https://stripe.com/docs/billing/subscriptions/build-subscriptions"
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
        >
          Stripe subscription billing docs <ExternalLink className="h-3 w-3" />
        </a>
      </section>
    </div>
  );
}
