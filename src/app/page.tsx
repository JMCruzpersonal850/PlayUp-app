import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Bell, CalendarCheck, MapPin, MessageSquare, Search, ShieldCheck, Trophy, Users } from "lucide-react";
import { GameCard } from "@/components/game-card";
import { LinkButton, PageShell } from "@/components/ui";
import { requireActiveUser } from "@/lib/api";
import { getGames, serializeGame } from "@/lib/games";
import { SPORTS } from "@/lib/constants";

export default async function LandingPage() {
  const user = await requireActiveUser();
  if (user) redirect(user.onboardingCompleted ? "/home" : "/onboarding");

  const games = (await getGames()).slice(0, 3).map((game) => serializeGame(game));

  return (
    <>
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-blue-50/80 via-white to-white">
        <div className="pointer-events-none absolute -right-24 top-[-6rem] h-96 w-96 rounded-full bg-blue-200/40 blur-3xl" />
        <PageShell className="relative py-14 sm:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-4 py-1.5 text-sm font-medium text-blue-700 shadow-sm">
                <MapPin className="h-4 w-4" /> Now live in Pensacola, FL
              </p>
              <h1 className="mt-5 text-4xl font-bold tracking-tight text-slate-900 sm:text-6xl">
                Find your next game.{" "}
                <span className="text-blue-600">Fill your roster.</span>
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-8 text-slate-600">
                PlayUp is the easiest way to discover pickup games nearby, host your own, and keep everyone
                organized from sign-up to final score.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <LinkButton href="/register" className="px-7 py-3 text-base">
                  Get started free <ArrowRight className="h-4 w-4" />
                </LinkButton>
                <LinkButton href="/games" variant="secondary" className="px-7 py-3 text-base">
                  Browse games
                </LinkButton>
              </div>
              <p className="mt-4 text-sm text-slate-500">
                Free for players · Pro Host membership for game organizers · 18+
              </p>
            </div>

            <div className="relative">
              <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-blue-900/5">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-900">Next game near you</p>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                    Open spots
                  </span>
                </div>
                {games[0] ? (
                  <GameCard game={games[0]} showShare={false} />
                ) : (
                  <p className="mt-6 text-sm text-slate-500">
                    No public games yet. Create an account and host the first one.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="mt-14 flex items-center gap-2 overflow-x-auto pb-2">
            <span className="mr-1 text-sm font-medium text-slate-500">Sports on PlayUp:</span>
            {SPORTS.slice(0, 8).map((sport) => (
              <Link
                key={sport}
                href={`/games?sport=${encodeURIComponent(sport)}`}
                className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-sm text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
              >
                {sport}
              </Link>
            ))}
          </div>
        </PageShell>
      </section>

      <PageShell className="py-14">
        <div className="mb-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">How PlayUp works</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">From group chat chaos to game day</h2>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Search, title: "Discover", copy: "Filter by sport, park, distance, skill, age, or time of day." },
            { icon: Users, title: "Join or host", copy: "Grab an open spot or publish a game with a full roster and waitlist." },
            { icon: MessageSquare, title: "Coordinate", copy: "Game chat, reminders, and notifications keep everyone on the same page." },
            { icon: Trophy, title: "Play & track", copy: "Check in, assign teams, record scores, and publish results that count." },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <item.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-3 font-semibold text-slate-900">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-6 text-slate-600">{item.copy}</p>
            </div>
          ))}
        </div>
      </PageShell>

      {games.length > 0 ? (
        <PageShell className="pb-16">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-600">Upcoming</p>
              <h2 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Games near you</h2>
            </div>
            <Link href="/games" className="text-sm font-semibold text-blue-600 hover:text-blue-700">
              View all games
            </Link>
          </div>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {games.map((game) => (
              <GameCard key={game.id} game={game} />
            ))}
          </div>
        </PageShell>
      ) : null}

      <PageShell className="pb-20">
        <div className="grid gap-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">For organizers</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Run better pickup games with PlayUp Pro
            </h2>
            <p className="mt-3 max-w-2xl text-slate-600">
              Unlock unlimited hosting, recurring games, private invites, team rosters, waitlist automation,
              game-day check-in, and verified results and stats.
            </p>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1.5"><CalendarCheck className="h-4 w-4 text-emerald-600" /> Recurring games</span>
              <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4 text-emerald-600" /> Teams & rosters</span>
              <span className="inline-flex items-center gap-1.5"><Bell className="h-4 w-4 text-emerald-600" /> Automated reminders</span>
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-emerald-600" /> Verified results</span>
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <LinkButton href="/pro" variant="host" className="w-full py-3">
              Explore Pro Host
            </LinkButton>
            <LinkButton href="/parks" variant="secondary" className="w-full py-3">
              Browse Pensacola parks
            </LinkButton>
          </div>
        </div>
      </PageShell>
    </>
  );
}
