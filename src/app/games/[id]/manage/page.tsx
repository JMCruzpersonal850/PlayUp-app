import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarDays, MapPin } from "lucide-react";
import { HostManagePanel } from "@/components/host-manage-panel";
import { Badge, PageShell, SectionHeading } from "@/components/ui";
import { isActivePro, requireActiveUser } from "@/lib/api";
import { getGameById } from "@/lib/games";
import { getSportConfig } from "@/lib/sports";
import { formatGameDate } from "@/lib/time";

export default async function ManageGamePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireActiveUser();
  if (!user) redirect(`/login?next=/games/${id}/manage`);
  if (!user.onboardingCompleted) redirect("/onboarding");

  const game = await getGameById(id);
  if (!game) notFound();
  if (game.hostId !== user.id) redirect(`/games/${id}`);
  if (!isActivePro(user)) redirect("/pro");

  const config = getSportConfig(game.sport);

  return (
    <PageShell>
      <Link href={`/games/${game.id}`} className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-700">
        <ArrowLeft className="h-4 w-4" /> Game details
      </Link>
      <SectionHeading
        eyebrow="Game day"
        title="Host management"
        description="Run the roster, check players in, assign teams, and publish the final result."
      />

      <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="blue">{game.sport} · {game.format}</Badge>
          <Badge tone={game.status === "COMPLETED" ? "emerald" : game.status === "CANCELLED" ? "rose" : "slate"}>
            {game.status.replace("_", " ")}
          </Badge>
          {game.isPrivate ? <Badge tone="amber">Private</Badge> : null}
        </div>
        <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">{game.title}</h2>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-600">
          <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-slate-400" /> {formatGameDate(game.dateTime)}</span>
          <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-slate-400" /> {game.parkName ?? game.location}</span>
        </div>
      </div>

      <HostManagePanel
        gameId={game.id}
        status={game.status}
        scored={config.scored}
        scoreLabel={config.scoreLabel ?? "Score"}
        scoreA={game.scoreA}
        scoreB={game.scoreB}
        winningSide={game.winningSide}
        resultsPublishedAt={game.resultsPublishedAt?.toISOString() ?? null}
        teamAName={game.teamA?.name ?? null}
        teamBName={game.teamB?.name ?? null}
        participants={game.participants.map((participant) => ({
          id: participant.id,
          userId: participant.userId,
          name: participant.user.name,
          avatarUrl: participant.user.avatarUrl,
          status: participant.status,
          team: participant.team,
          attendance: participant.attendance,
          checkedInAt: participant.checkedInAt?.toISOString() ?? null,
          isHost: participant.userId === game.hostId,
        }))}
      />
    </PageShell>
  );
}
