import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CalendarDays, MessageSquare, Trophy, Users } from "lucide-react";
import { ChatPanel } from "@/components/chat-panel";
import { DisbandTeamButton, TeamRoster } from "@/components/team-roster";
import { JoinTeamButton } from "@/components/teams-client";
import { Avatar, Badge, Card, EmptyState, PageShell } from "@/components/ui";
import { requireActiveUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { getTeamAccess, getTeamStats, teamMemberInclude } from "@/lib/teams";
import { formatGameDate } from "@/lib/time";

export default async function TeamDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireActiveUser();
  if (!user) redirect(`/login?next=/teams/${id}`);
  if (!user.onboardingCompleted) redirect("/onboarding");

  const team = await prisma.team.findUnique({
    where: { id },
    include: {
      captain: { select: { id: true, name: true, avatarUrl: true } },
      members: { include: teamMemberInclude, orderBy: { createdAt: "asc" } },
    },
  });
  if (!team) notFound();

  const [{ membership, isManager, isActiveMember }, stats] = await Promise.all([
    getTeamAccess(id, user.id),
    getTeamStats(id),
  ]);

  const [messages, upcomingGames, viewer] = await Promise.all([
    isActiveMember
      ? prisma.teamMessage.findMany({
          where: { teamId: id },
          include: { user: { select: { id: true, name: true, avatarUrl: true } } },
          orderBy: { createdAt: "asc" },
          take: 100,
        })
      : Promise.resolve([]),
    prisma.game.findMany({
      where: { OR: [{ teamAId: id }, { teamBId: id }], dateTime: { gte: new Date() }, status: { in: ["OPEN", "FULL", "IN_PROGRESS"] } },
      include: { teamA: { select: { id: true, name: true } }, teamB: { select: { id: true, name: true } }, _count: { select: { participants: true } } },
      orderBy: { dateTime: "asc" },
      take: 12,
    }),
    prisma.user.findUnique({ where: { id: user.id }, include: { subscription: true } }),
  ]);

  if (isActiveMember) {
    await prisma.teamMember.update({ where: { id: membership!.id }, data: { chatReadAt: new Date() } });
  }

  const viewerPro = Boolean(viewer?.role === "ADMIN" || (viewer?.subscription && ["ACTIVE", "TRIALING"].includes(viewer.subscription.status)));

  return (
    <PageShell>
      <Link href="/teams" className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-700">
        <ArrowLeft className="h-4 w-4" /> All teams
      </Link>

      <section className="mb-8 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 p-6 text-white sm:p-8">
          <div className="flex flex-wrap items-start gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white/15 text-2xl font-bold">
              {team.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={team.logoUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                team.name.slice(0, 1).toUpperCase()
              )}
            </span>
            <div className="min-w-0 flex-1">
              <Badge className="bg-white/15 text-white">{team.sport}</Badge>
              <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{team.name}</h1>
              <p className="mt-1 text-sm text-blue-100">
                Captain {team.captain.name} · {team.members.filter((m) => m.status === "ACTIVE").length} active member
                {team.members.filter((m) => m.status === "ACTIVE").length === 1 ? "" : "s"}
              </p>
              {team.description ? <p className="mt-3 max-w-2xl text-sm leading-6 text-blue-50">{team.description}</p> : null}
            </div>
            <div className="flex flex-col gap-2">
              {!membership || membership.status === "DECLINED" ? <JoinTeamButton teamId={team.id} /> : null}
              {isActiveMember ? (
                <Link
                  href={`/messages`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-4 py-2 text-xs font-semibold text-white hover:bg-white/25"
                >
                  <MessageSquare className="h-3.5 w-3.5" /> Messages
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="space-y-6">
          <Card>
            <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-slate-900">
              <Users className="h-5 w-5 text-blue-600" /> Roster
            </h2>
            <TeamRoster
              teamId={team.id}
              viewerId={user.id}
              isManager={isManager}
              viewerCanManage={viewerPro}
              members={team.members.map((member) => ({
                id: member.id,
                userId: member.userId,
                role: member.role,
                status: member.status,
                name: member.user.name,
                avatarUrl: member.user.avatarUrl,
              }))}
            />
            {membership?.role === "CAPTAIN" ? (
              <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
                <DisbandTeamButton teamId={team.id} />
              </div>
            ) : null}
          </Card>

          {isActiveMember ? (
            <Card>
              <h2 className="text-lg font-semibold text-slate-900">Team chat</h2>
              <p className="mb-4 mt-1 text-sm text-slate-600">Plan rosters, rides, and game days with your team.</p>
              <ChatPanel
                endpoint={`/api/teams/${team.id}/messages`}
                initialMessages={messages.map((message) => ({
                  id: message.id,
                  body: message.body,
                  createdAt: message.createdAt.toISOString(),
                  user: message.user,
                }))}
                placeholder="Message the team..."
              />
            </Card>
          ) : (
            <Card className="bg-slate-50">
              <p className="text-sm text-slate-600">Join this team to see team chat and be included in team games and stats.</p>
            </Card>
          )}
        </div>

        <aside className="space-y-5">
          <Card>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <Trophy className="h-5 w-5 text-amber-500" /> Team record
            </h2>
            <div className="mt-4 grid grid-cols-4 gap-3 text-center">
              {[
                ["Played", stats.played],
                ["Wins", stats.wins],
                ["Losses", stats.losses],
                ["Draws", stats.draws],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl bg-slate-50 px-2 py-3">
                  <p className="text-xl font-bold text-slate-900">{value}</p>
                  <p className="text-[11px] font-medium text-slate-500">{label}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-500">From completed games where this team was tagged as Team A or Team B.</p>
            {stats.recentGames.length > 0 ? (
              <ul className="mt-4 divide-y divide-slate-100">
                {stats.recentGames.slice(0, 6).map((game) => (
                  <li key={game.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <Link href={`/games/${game.id}`} className="block truncate text-sm font-semibold text-slate-900 hover:text-blue-600">
                        {game.title}
                      </Link>
                      <p className="truncate text-xs text-slate-500">{formatGameDate(game.dateTime)} · {game.parkName}</p>
                    </div>
                    {game.scoreA != null && game.scoreB != null ? (
                      <span className="shrink-0 rounded-lg bg-slate-900 px-2 py-1 text-xs font-bold text-white">
                        {game.scoreA}–{game.scoreB}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>

          <Card>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <CalendarDays className="h-5 w-5 text-blue-600" /> Upcoming team games
            </h2>
            {upcomingGames.length > 0 ? (
              <ul className="mt-3 space-y-3">
                {upcomingGames.map((game) => {
                  const opponent = game.teamAId === id ? game.teamB?.name : game.teamA?.name;
                  return (
                    <li key={game.id} className="rounded-xl border border-slate-200 p-3">
                      <Link href={`/games/${game.id}`} className="text-sm font-semibold text-slate-900 hover:text-blue-600">
                        {game.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatGameDate(game.dateTime)} · {game.parkName}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">
                        {opponent ? `vs ${opponent}` : "Opponent TBD"} · {game._count.participants} players
                      </p>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="mt-3">
                <EmptyState title="No team games scheduled" description="Ask a Pro Host to tag this team when they set up teams for a game." />
              </div>
            )}
          </Card>

          <Card className="bg-slate-50">
            <div className="flex items-center gap-2">
              <Avatar name={team.captain.name} src={team.captain.avatarUrl} size="sm" />
              <Link href={`/players/${team.captain.id}`} className="text-sm font-semibold text-slate-900 hover:text-blue-600">
                {team.captain.name}
              </Link>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Team created {team.createdAt.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
            </p>
          </Card>
        </aside>
      </div>
    </PageShell>
  );
}
