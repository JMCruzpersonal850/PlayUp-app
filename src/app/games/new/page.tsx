import Link from "next/link";
import { redirect } from "next/navigation";
import { Check, Sparkles } from "lucide-react";
import { CreateGameForm } from "@/components/create-game-form";
import { LinkButton, PageShell, SectionHeading } from "@/components/ui";
import { isActivePro, requireActiveUser } from "@/lib/api";
import { listParkRecords } from "@/lib/parks-server";

export default async function NewGamePage({
  searchParams,
}: {
  searchParams: Promise<{ park?: string }>;
}) {
  const user = await requireActiveUser();
  if (!user) redirect("/login?next=/games/new");
  if (!user.onboardingCompleted) redirect("/onboarding");

  const { park } = await searchParams;
  const pro = isActivePro(user);

  if (!pro) {
    return (
      <PageShell className="max-w-2xl">
        <SectionHeading
          eyebrow="Host a game"
          title="PlayUp Pro unlocks hosting"
          description="Hosting pickup games is a Pro Host feature. Upgrade to publish public or private games, manage rosters and waitlists, and track results."
        />
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <Sparkles className="h-6 w-6" />
          </span>
          <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
            {[
              "Publish unlimited public and private games",
              "Recurring weekly or bi-weekly sessions",
              "Automatic waiting list and promotion when spots open",
              "Team rosters, game chat, reminders, check-in, scores and verified results",
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> {item}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-3">
            <LinkButton href="/pro" variant="host" className="px-6 py-3">See Pro plans</LinkButton>
            <LinkButton href="/games" variant="secondary" className="px-6 py-3">Browse games instead</LinkButton>
          </div>
        </div>
      </PageShell>
    );
  }

  const parks = (await listParkRecords()).map((item) => ({
    id: item.id,
    name: item.name,
    city: item.city,
    state: item.state,
    latitude: item.latitude,
    longitude: item.longitude,
  }));

  return (
    <PageShell className="max-w-4xl">
      <SectionHeading
        eyebrow="Hosting"
        title="Create a game"
        description="A quick five-step setup: sport, venue, time, roster settings, and you're live."
      />
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <CreateGameForm parks={parks} preselectedParkId={park} />
      </div>
      <p className="mt-6 text-sm text-slate-600">
        Looking for players instead?{" "}
        <Link href="/players" className="font-semibold text-blue-600 hover:text-blue-700">
          Browse the player directory
        </Link>
        .
      </p>
    </PageShell>
  );
}
