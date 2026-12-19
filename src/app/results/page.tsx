import Link from "next/link";
import { redirect } from "next/navigation";
import { Trophy } from "lucide-react";
import { Badge, Card, EmptyState, PageShell, SectionHeading } from "@/components/ui";
import { requireActiveUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { formatGameDate } from "@/lib/time";

export default async function ResultsPage() {
  const user = await requireActiveUser();
  if (!user) redirect("/login?next=/results");

  const games = await prisma.game.findMany({
    where: { status: "COMPLETED", isPrivate: false, resultsPublishedAt: { not: null } },
    include: {
      teamA: { select: { id: true, name: true } },
      teamB: { select: { id: true, name: true } },
      host: { select: { id: true, name: true } },
    },
    orderBy: { dateTime: "desc" },
    take: 40,
  });

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Results"
        title="Final scores & results"
        description="Published results from completed public games around Pensacola. Scores count toward player and team stats."
      />
      {games.length === 0 ? (
        <EmptyState
          title="No published results yet"
          description="Once a host completes a game and publishes the final score, it shows up here."
          action={<Link href="/games" className="inline-flex rounded-full bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Browse upcoming games</Link>}
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {games.map((game) => {
            const a = game.teamA?.name ?? "Team A";
            const b = game.teamB?.name ?? "Team B";
            const winner = game.winningSide === "A" ? a : game.winningSide === "B" ? b : null;
            return (
              <Card key={game.id} className="flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge tone="blue">{game.sport} · {game.format}</Badge>
                  <span className="text-xs text-slate-500">
                    {new Date(game.dateTime).toLocaleDateString("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric" })}
                  </span>
                </div>
                <Link href={`/games/${game.id}`} className="mt-3 text-lg font-semibold text-slate-900 hover:text-blue-600">
                  {game.title}
                </Link>
                <p className="mt-0.5 text-xs text-slate-500">
                  {formatGameDate(game.dateTime)} · {game.parkName ?? game.location} · Host {game.host.name}
                </p>
                <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-2xl bg-slate-50 p-4 text-center">
                  <div>
                    <p className={`text-sm font-semibold ${winner === a ? "text-emerald-700" : "text-slate-700"}`}>{a}</p>
                    <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{game.scoreA ?? "–"}</p>
                    {game.teamAId ? <Link href={`/teams/${game.teamAId}`} className="mt-1 inline-flex text-[11px] font-semibold text-blue-600 hover:underline">Team page</Link> : null}
                  </div>
                  <span className="text-xs font-semibold uppercase text-slate-400">vs</span>
                  <div>
                    <p className={`text-sm font-semibold ${winner === b ? "text-emerald-700" : "text-slate-700"}`}>{b}</p>
                    <p className="mt-1 text-3xl font-bold tracking-tight text-slate-900">{game.scoreB ?? "–"}</p>
                    {game.teamBId ? <Link href={`/teams/${game.teamBId}`} className="mt-1 inline-flex text-[11px] font-semibold text-blue-600 hover:underline">Team page</Link> : null}
                  </div>
                </div>
                <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-slate-600">
                  <Trophy className="h-3.5 w-3.5 text-amber-500" />
                  {winner ? `${winner} won` : game.winningSide === "DRAW" ? "Draw" : "Score recorded"}
                </p>
              </Card>
            );
          })}
        </div>
      )}
    </PageShell>
  );
}
