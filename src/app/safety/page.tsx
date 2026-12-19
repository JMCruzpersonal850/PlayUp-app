import Link from "next/link";
import { Flag, HeartHandshake, LifeBuoy, ShieldCheck, Siren, UserX } from "lucide-react";
import { Card, PageShell, SectionHeading } from "@/components/ui";

export const metadata = { title: "Safety Center" };

export default function SafetyPage() {
  return (
    <PageShell className="max-w-4xl">
      <SectionHeading
        eyebrow="Safety"
        title="Safety center"
        description="PlayUp is built around public parks and community trust. Here's how to keep games fun and safe."
      />
      <div className="grid gap-5 md:grid-cols-2">
        {[
          {
            icon: ShieldCheck,
            title: "Meet in public",
            copy: "All seeded venues are public Pensacola parks. Meet at the court or field in the game details, and tell a friend where you're playing.",
          },
          {
            icon: Siren,
            title: "Emergencies",
            copy: "If someone is hurt or in danger, call 911 first. Then let the host know so the game can pause and players can be informed.",
          },
          {
            icon: Flag,
            title: "Report problems",
            copy: "Use the Report button on any game, player, or post. Admins review reports and can remove content or suspend accounts.",
          },
          {
            icon: UserX,
            title: "Block when needed",
            copy: "Blocking a player stops them from messaging you, adding you as a friend, or inviting you to games. Manage blocks from Friends or Settings.",
          },
        ].map((item) => (
          <Card key={item.title}>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <item.icon className="h-5 w-5" />
            </span>
            <h2 className="mt-3 font-semibold text-slate-900">{item.title}</h2>
            <p className="mt-1.5 text-sm leading-6 text-slate-600">{item.copy}</p>
          </Card>
        ))}
      </div>

      <Card className="mt-6 border-blue-200 bg-blue-50/60">
        <h2 className="flex items-center gap-2 font-semibold text-slate-900">
          <HeartHandshake className="h-5 w-5 text-blue-600" /> Respect the game
        </h2>
        <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
          <li>• Match the skill level and age range the host sets for the game.</li>
          <li>• Show up on time, or leave the roster so the waitlist can move up.</li>
          <li>• Call your own fouls, share the ball, and keep trash talk friendly.</li>
          <li>• Only 18+ players may hold accounts and join games.</li>
        </ul>
      </Card>

      <Card className="mt-5">
        <h2 className="flex items-center gap-2 font-semibold text-slate-900">
          <LifeBuoy className="h-5 w-5 text-blue-600" /> Need help with an account or report?
        </h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Visit <Link href="/help" className="font-semibold text-blue-600 hover:underline">Help & Support</Link> for account,
          billing, and hosting questions.
        </p>
      </Card>
    </PageShell>
  );
}
