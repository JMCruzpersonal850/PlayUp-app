import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, Clock, Plus, Sparkles, Trophy } from "lucide-react";
import { GameCard } from "@/components/game-card";
import { EmptyState, LinkButton, PageShell, SectionHeading } from "@/components/ui";
import { isActivePro, requireActiveUser } from "@/lib/api";
import { gameInclude, serializeGame } from "@/lib/games";
import { prisma } from "@/lib/prisma";

export default async function MyGamesPage() {
  const user = await requireActiveUser();
  if (!user) redirect("/login?next=/my-games");
  if (!user.onboardingCompleted) redirect("/onboarding");

  const now = new Date();
  const pro = isActivePro(user);

  const [hostingUpcoming, hostingPast, participations] = await Promise.all([
    prisma.game.findMany({
      where: { hostId: user.id, dateTime: { gte: now }, status: { in: ["OPEN", "FULL", "IN_PROGRESS"] } },
      include: gameInclude,
      orderBy: { dateTime: "asc" },
    }),
    prisma.game.findMany({
      where: { hostId: user.id, OR: [{ dateTime: { lt: now } }, { status: { in: ["COMPLETED", "CANCELLED"] } }] },
      include: gameInclude,
      orderBy: { dateTime: "desc" },
      take: 12,
    }),
    prisma.gameParticipant.findMany({
      where: { userId: user.id, game: { hostId: { not: user.id } } },
      include: { game: { include: gameInclude } },
      orderBy: { game: { dateTime: "asc" } },
      take: 40,
    }),
  ]);

  const playing = participations
    .filter((p) => p.status === "JOINED" && p.game.dateTime >= now && ["OPEN", "FULL", "IN_PROGRESS"].includes(p.game.status))
    .map((p) => serializeGame(p.game));
  const waitlisted = participations
    .filter((p) => p.status === "WAITLISTED" && p.game.dateTime >= now && ["OPEN", "FULL"].includes(p.game.status))
    .map((p) => serializeGame(p.game));
  const history = participations
    .filter((p) => p.game.status === "COMPLETED" || p.game.status === "CANCELLED" || p.game.dateTime < now)
    .map((p) => serializeGame(p.game))
    .reverse();

  const hosting = hostingUpcoming.map((game) => serializeGame(game));
  const hostedPast = hostingPast.map((game) => serializeGame(game));
  const nextHosted = hosting[0];

  const sections = [
    {
      title: "Hosting next",
      description: "Games you created that are still coming up.",
      games: hosting,
      empty: "You don't have any upcoming games. Host one and fill the roster.",
      action: pro ? (
        <LinkButton href="/games/new" variant="host"><Plus className="h-4 w-4" /> Host a game</LinkButton>
      ) : (
        <LinkButton href="/pro" variant="host"><Sparkles className="h-4 w-4" /> Upgrade to Pro Host</LinkButton>
      ),
      manage: true,
    },
    {
      title: "Playing in",
      description: "Games you've joined as a player.",
      games: playing,
      empty: "You haven't joined any upcoming games yet.",
      action: <LinkButton href="/games">Find a game</LinkButton>,
    },
    {
      title: "Waiting list",
      description: "Full games where you're next in line if a spot opens.",
      games: waitlisted,
      empty: "You're not on any waiting lists.",
    },
    {
      title: "History",
      description: "Completed and past games you hosted or played in.",
      games: [...hostedPast, ...history].filter(
        (game, index, all) => all.findIndex((item) => item.id === game.id) === index,
      ),
      empty: "No finished games yet. Your results and stats will show up here.",
    },
  ];

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Your schedule"
        title="My games"
        description="Everything you're hosting, playing in, waiting on, and have finished."
        action={
          pro ? (
            <LinkButton href="/games/new" variant="host"><Plus className="h-4 w-4" /> Host game</LinkButton>
          ) : (
            <LinkButton href="/pro" variant="host"><Sparkles className="h-4 w-4" /> Go Pro</LinkButton>
          )
        }
      />

      {nextHosted ? (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-700">
              <Trophy className="h-4 w-4" /> Next game you host
            </p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{nextHosted.title}</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4" /> {new Date(nextHosted.dateTime).toLocaleString("en-US", { timeZone: "America/Chicago", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} Central</span>
              <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4" /> {nextHosted.participants.filter((p) => p.status === "JOINED").length}/{nextHosted.maxPlayers} players</span>
            </p>
          </div>
          <LinkButton href={`/games/${nextHosted.id}/manage`} variant="host">Open game day</LinkButton>
        </div>
      ) : null}

      <div className="space-y-12">
        {sections.map((section) => (
          <section key={section.title}>
            <div className="mb-4">
              <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">{section.title}</h2>
              <p className="mt-1 text-sm text-slate-600">{section.description}</p>
            </div>
            {section.games.length > 0 ? (
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {section.games.map((game) => (
                  <div key={game.id} className="space-y-2">
                    <GameCard game={game} showShare={false} />
                    {section.manage && game.hostId === user.id && !["CANCELLED"].includes(game.status ?? "") ? (
                      <div className="flex gap-3 text-xs font-semibold">
                        <Link href={`/games/${game.id}/manage`} className="text-emerald-700 hover:underline">Manage game day</Link>
                        <Link href={`/games/${game.id}/edit`} className="text-blue-600 hover:underline">Edit details</Link>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState title={`Nothing in ${section.title.toLowerCase()}`} description={section.empty} action={section.action} />
            )}
          </section>
        ))}
      </div>
    </PageShell>
  );
}
