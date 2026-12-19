import Link from "next/link";
import { redirect } from "next/navigation";
import { PageShell, SectionHeading } from "@/components/ui";
import { requireActiveUser } from "@/lib/api";

export const metadata = { title: "Privacy Policy" };

const sections = [
  {
    title: "1. Information we collect",
    body: "Account details (name, email, hashed password), profile details you choose to add (avatar, bio, city, date of birth, favorite sports, skill levels), game and team activity (rosters, messages, posts, results, attendance), membership and billing status, and basic technical logs needed to run and secure the service. Payment card details are handled by Stripe and never stored on PlayUp servers.",
  },
  {
    title: "2. How we use information",
    body: "To run your account and onboarding, show relevant games and players, send notifications and game reminders you request, process memberships, keep the community safe, and improve the product. We do not sell personal information.",
  },
  {
    title: "3. What other players can see",
    body: "Your name, avatar, city/state, bio, sports, skill levels, teams, friends, hosted/joined games, and published results are visible to other signed-in players according to your profile visibility setting (public, friends, or private). Your email address, date of birth, and notification settings are private. Direct messages and team/game chats are visible to the participants of that conversation.",
  },
  {
    title: "4. Service providers",
    body: "We use hosting and database providers to operate PlayUp, Stripe for subscription billing, Resend for transactional email when configured, and optionally Google Maps for map display. These providers process data on our behalf under their own terms.",
  },
  {
    title: "5. Your choices",
    body: "You can update your profile and notification preferences in Settings, control profile visibility, block other players, leave teams and games, and request account deletion by contacting support. Some records (for example completed game results and safety reports) may be retained where needed for integrity and safety.",
  },
  {
    title: "6. Adults only",
    body: "PlayUp is for people 18 and older. We do not knowingly collect information from anyone under 18.",
  },
  {
    title: "7. Draft notice",
    body: "This policy is a product draft prepared for development. It must be reviewed and finalized by the product owner and legal counsel, including jurisdiction-specific disclosures, retention periods, and contact details, before launch.",
  },
];

export default async function PrivacyPage() {
  const user = await requireActiveUser();
  return (
    <PageShell className="max-w-3xl">
      <SectionHeading eyebrow="Legal" title="Privacy Policy" description="Draft for owner and legal review." />
      <div className="space-y-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        {sections.map((section) => (
          <section key={section.title}>
            <h2 className="font-semibold text-slate-900">{section.title}</h2>
            <p className="mt-1.5 text-sm leading-7 text-slate-600">{section.body}</p>
          </section>
        ))}
        <div className="flex flex-wrap gap-4 border-t border-slate-100 pt-5 text-sm font-semibold text-blue-600">
          <Link href="/terms" className="hover:underline">Terms of Service</Link>
          <Link href="/safety" className="hover:underline">Safety Center</Link>
          {user ? <Link href="/settings" className="hover:underline">Back to settings</Link> : null}
        </div>
      </div>
    </PageShell>
  );
}
