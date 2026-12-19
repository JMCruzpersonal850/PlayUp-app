import Link from "next/link";
import { CreditCard, LifeBuoy, MapPin, MessageSquare, Sparkles, Users } from "lucide-react";
import { Card, PageShell, SectionHeading } from "@/components/ui";

export const metadata = { title: "Help & Support" };

const faqs = [
  {
    q: "Is PlayUp free?",
    a: "Yes for players. Creating an account, joining games, messaging, teams, community posts, and stats are free. Hosting games and managing teams requires a Pro Host membership.",
    icon: Users,
  },
  {
    q: "How do I host a game?",
    a: "Open Host from the bottom navigation or go to Host a game. Choose the sport, pick a park, set the date and time, configure the roster and rules, then publish. Hosting requires an active Pro membership.",
    icon: Sparkles,
  },
  {
    q: "How does the waiting list work?",
    a: "When a game is full you can join the waiting list. If a rostered player leaves, the earliest waitlisted player is promoted automatically and notified. Hosts can also promote or remove players from the host console.",
    icon: LifeBuoy,
  },
  {
    q: "How do I manage or cancel my Pro membership?",
    a: "Go to Pro Host from your profile or Settings. If Stripe billing is configured, Manage billing opens the secure Stripe portal for invoices, payment methods, and cancellation. Without Stripe keys in local development, a test-only activation is available and no payment is collected.",
    icon: CreditCard,
  },
  {
    q: "Where are games played?",
    a: "Games are tied to parks in the city you choose. Pensacola parks include addresses, mapped locations, directions, and the sports available at each park. Each game lists its park and meeting point.",
    icon: MapPin,
  },
  {
    q: "How do I report someone or something?",
    a: "Use Report on a game, player, or community post. Choose a reason and add details. Admins review every report and can remove content or suspend accounts.",
    icon: MessageSquare,
  },
];

export default function HelpPage() {
  return (
    <PageShell className="max-w-4xl">
      <SectionHeading
        eyebrow="Support"
        title="Help & support"
        description="Answers to common questions about playing, hosting, and membership."
      />
      <div className="grid gap-4 md:grid-cols-2">
        {faqs.map((faq) => (
          <Card key={faq.q}>
            <div className="flex items-start gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <faq.icon className="h-4 w-4" />
              </span>
              <div>
                <h2 className="font-semibold text-slate-900">{faq.q}</h2>
                <p className="mt-1.5 text-sm leading-6 text-slate-600">{faq.a}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="mt-6">
        <h2 className="text-lg font-semibold text-slate-900">Still need help?</h2>
        <p className="mt-1.5 text-sm leading-6 text-slate-600">
          Account-specific help (login issues, billing questions, account deletion, or safety follow-ups) is handled by the
          PlayUp support team. Contact details must be configured by the product owner before launch; no support inbox is
          connected in this build.
        </p>
        <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold text-blue-600">
          <Link href="/safety" className="hover:underline">Safety center</Link>
          <Link href="/terms" className="hover:underline">Terms of Service</Link>
          <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
          <Link href="/forgot-password" className="hover:underline">Reset your password</Link>
        </div>
      </Card>
    </PageShell>
  );
}
