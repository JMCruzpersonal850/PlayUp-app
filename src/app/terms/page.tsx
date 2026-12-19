import Link from "next/link";
import { PageShell, SectionHeading } from "@/components/ui";

export const metadata = { title: "Terms of Service" };

const sections = [
  {
    title: "1. Eligibility",
    body: "PlayUp is a service for adults 18 and older. By creating an account you confirm that you meet this requirement and that the information you provide is accurate.",
  },
  {
    title: "2. Free player accounts",
    body: "Player accounts are free. You can discover and join games, message players, join teams, post in the community, and track your results. You are responsible for activity under your account and for keeping your password secure.",
  },
  {
    title: "3. Pro Host memberships",
    body: "Pro Host is a paid subscription that unlocks hosting and organizer tools. Plans are offered monthly and annually at the prices shown at checkout. Subscriptions renew automatically until cancelled, and you can manage or cancel through the billing portal. Pricing and features may change with notice as permitted by law.",
  },
  {
    title: "4. Pickup games and safety",
    body: "PlayUp helps players organize pickup sports, but games are run by volunteer hosts. Physical activity carries inherent risk. You participate at your own risk, and you agree to follow park rules, play fairly, and meet at public venues. PlayUp does not provide insurance, supervision, or medical services.",
  },
  {
    title: "5. Community rules",
    body: "Be respectful. Harassment, hate speech, threats, spam, impersonation, and unsafe or illegal behavior are not allowed. We may remove content, suspend or close accounts, and cancel games to protect the community.",
  },
  {
    title: "6. User content",
    body: "You keep ownership of content you post and give PlayUp permission to host, display, and distribute it within the service. You are responsible for having the rights to what you upload.",
  },
  {
    title: "7. Draft notice",
    body: "These terms are a product draft prepared for development. They must be reviewed and finalized by the product owner and legal counsel before launch, including payment, cancellation, liability, and dispute terms.",
  },
];

export default function TermsPage() {
  return (
    <PageShell className="max-w-3xl">
      <SectionHeading eyebrow="Legal" title="Terms of Service" description="Draft for owner and legal review." />
      <div className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        {sections.map((section) => (
          <section key={section.title}>
            <h2 className="font-semibold text-slate-900">{section.title}</h2>
            <p className="mt-1.5 text-sm leading-7 text-slate-600">{section.body}</p>
          </section>
        ))}
        <div className="flex flex-wrap gap-4 border-t border-slate-100 pt-5 text-sm font-semibold text-blue-600">
          <Link href="/privacy" className="hover:underline">Privacy Policy</Link>
          <Link href="/safety" className="hover:underline">Safety Center</Link>
          <Link href="/help" className="hover:underline">Help & Support</Link>
        </div>
      </div>
    </PageShell>
  );
}
