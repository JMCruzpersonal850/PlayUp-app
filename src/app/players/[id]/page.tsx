import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Award, CalendarDays, MapPin, Pencil, Trophy, Users } from "lucide-react";
import { PlayerActions } from "@/components/player-actions";
import { ReportButton } from "@/components/report-button";
import { Avatar, Badge, Card, EmptyState, PageShell } from "@/components/ui";
import { getUserStats, parseJsonList, parseJsonRecord, requireActiveUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { formatGameDate } from "@/lib/time";

export default async function PlayerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await requireActiveUser();
  if (!viewer) redirect(`/login?next=/players/${id}`);

  const player = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      avatarUrl: true,
      bio: true,
      city: true,
      state: true,
      location: true,
      favoriteSports: true,
      skillLevels: true,
      profileVisibility: true,
      isSuspended: true,
      createdAt: true,
      subscription: { select: { status: true, currentPeriodEnd: true } },
    },
  });
  if (!player || player.isSuspended) notFound();

  const isSelf = viewer.id === id;
  const isAdmin = viewer.role === "ADMIN";
  if (!isSelf && !isAdmin) {
    const blocked = await prisma.block.findFirst({
      where: { OR: [{ blockerId: id, blockedId: viewer.id }, { blockerId: viewer.id, blockedId: id }] },
    });
    if (blocked) notFound();
  }

  const friendship = isSelf
    ? null
    : await prisma.friendship.findFirst({
        where: { OR: [{ requesterId: viewer.id, addresseeId: id }, { requesterId: id, addresseeId: viewer.id }] },
      });
  const isFriend = friendship?.status === "ACCEPTED";

  if (!isSelf && !isAdmin) {
    if (player.profileVisibility === "PRIVATE" || (player.profileVisibility === "FRIENDS" && !isFriend)) {
      return (
        <PageShell className="max-w-2xl">
          <EmptyState
            title="This profile is private"
            description={
              player.profileVisibility === "FRIENDS"
                ? `${player.name} shares their profile with friends only.`
                : `${player.name} keeps their profile private.`
            }
            action={
              friendship?.status === "PENDING" && friendship.addresseeId === id ? (
                <PlayerActions
                  playerId={id}
                  friendship={{ id: friendship.id, status: friendship.status, requesterId: friendship.requesterId }}
                />
              ) : friendship?.status === "PENDING" && friendship.requesterId === id ? (
                <PlayerActions
                  playerId={id}
                  friendship={{ id: friendship.id, status: friendship.status, requesterId: friendship.requesterId }}
                />
              ) : (
                <PlayerActions playerId={id} friendship={null} />
              )
            }
          />
        </PageShell>
      );
    }
  }

  const [stats, teams, upcoming, hostedCount] = await Promise.all([
    getUserStats(id),
    prisma.teamMember.findMany({
      where: { userId: id, status: "ACTIVE" },
      include: { team: { select: { id: true, name: true, sport: true } } },
      take: 12,
    }),
    prisma.gameParticipant.findMany({
      where: { userId: id, status: { in: ["JOINED", "WAITLISTED"] }, game: { dateTime: { gte: new Date() }, status: { in: ["OPEN", "FULL", "IN_PROGRESS"] } } },
      include: { game: { select: { id: true, title: true, sport: true, dateTime: true, parkName: true, status: true, isPrivate: true } } },
      orderBy: { game: { dateTime: "asc" } },
      take: 6,
    }),
    prisma.game.count({ where: { hostId: id, status: "COMPLETED" } }),
  ]);

  const favoriteSports = parseJsonList(player.favoriteSports);
  const skillLevels = parseJsonRecord(player.skillLevels);
  const isPro = player.subscription?.status === "ACTIVE";
  const totalGames = stats.gamesPlayed;
  const achievements = [
    { label: "First game played", earned: totalGames >= 1 },
    { label: "5 games played", earned: totalGames >= 5 },
    { label: "10 games played", earned: totalGames >= 10 },
    { label: "Reliable teammate (3+ attended)", earned: stats.attended >= 3 },
    { label: "Game host", earned: hostedCount >= 1 },
    { label: "Pro Host", earned: isPro },
  ];
  const visibleUpcoming = isSelf || isAdmin ? upcoming : upcoming.filter((item) => !item.game.isPrivate);
  const memberSince = player.createdAt.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <PageShell>
      <Link href="/players" className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-700">
        <ArrowLeft className="h-4 w-4" /> Player directory
      </Link>

      <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-5">
          <Card className="text-center sm:text-left">
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
              <Avatar name={player.name} src={player.avatarUrl} size="lg" />
              <div className="flex-1">
                <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <h1 className="text-2xl font-bold text-slate-900">{player.name}</h1>
                  {isPro ? <Badge tone="emerald">Pro Host</Badge> : null}
                  {isSelf ? <Badge tone="blue">You</Badge> : null}
                </div>
                <p className="mt-1 flex items-center justify-center gap-1.5 text-sm text-slate-500 sm:justify-start">
                  <MapPin className="h-4 w-4" /> {player.city && player.state ? `${player.city}, ${player.state}` : player.location || "Location not set"}
                </p>
                <p className="mt-0.5 text-xs text-slate-400">Member since {memberSince}</p>
              </div>
            </div>
            {player.bio ? <p className="mt-4 text-sm leading-6 text-slate-700">{player.bio}</p> : null}

            <div className="mt-5">
              {isSelf ? (
                <Link href="/profile" className="inline-flex items-center gap-2 rounded-full bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
                  <Pencil className="h-4 w-4" /> Edit profile
                </Link>
              ) : (
                <PlayerActions
                  playerId={id}
                  friendship={
                    friendship
                      ? { id: friendship.id, status: friendship.status, requesterId: friendship.requesterId }
                      : null
                  }
                />
              )}
            </div>
            {!isSelf ? (
              <div className="mt-4">
                <ReportButton targetType="USER" targetId={id} />
              </div>
            ) : null}
          </Card>

          <Card>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Sports & skill</h2>
            {favoriteSports.length > 0 ? (
              <div className="mt-3 space-y-2">
                {favoriteSports.map((sport) => (
                  <div key={sport} className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-slate-800">{sport}</span>
                    <Badge tone="blue">{skillLevels[sport] ?? "Intermediate"}</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-500">No favorite sports listed yet.</p>
            )}
          </Card>

          <Card>
            <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
              <Users className="h-4 w-4" /> Teams
            </h2>
            {teams.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {teams.map((membership) => (
                  <Link
                    key={membership.id}
                    href={`/teams/${membership.team.id}`}
                    className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700"
                  >
                    {membership.team.name} · {membership.team.sport}
                  </Link>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-500">Not on a team yet.</p>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: "Games played", value: stats.gamesPlayed },
              { label: "Games hosted", value: stats.gamesHosted },
              { label: "Wins", value: stats.wins },
              { label: "Losses", value: stats.losses },
            ].map((item) => (
              <Card key={item.label} className="p-4 text-center sm:text-left">
                <p className="text-2xl font-bold text-slate-900">{item.value}</p>
                <p className="mt-1 text-xs font-medium text-slate-500">{item.label}</p>
              </Card>
            ))}
          </div>

          <Card>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <Trophy className="h-5 w-5 text-blue-600" /> Player statistics
            </h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Attendance</dt>
                <dd className="mt-1 text-slate-800">{stats.attended} present · {stats.absent} absent</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Record</dt>
                <dd className="mt-1 text-slate-800">{stats.wins}W – {stats.losses}L</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Hosted (completed)</dt>
                <dd className="mt-1 text-slate-800">{stats.gamesHosted}</dd>
              </div>
            </dl>
            <p className="mt-4 text-xs text-slate-500">
              Stats come from completed games with published results and confirmed attendance. Wins and losses count when you were assigned to Team A or B.
            </p>
          </Card>

          <Card>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <Award className="h-5 w-5 text-amber-500" /> Achievements
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {achievements.map((item) => (
                <Badge key={item.label} tone={item.earned ? "emerald" : "slate"} className={item.earned ? "" : "opacity-60"}>
                  {item.earned ? "✓ " : "○ "}
                  {item.label}
                </Badge>
              ))}
            </div>
          </Card>

          <Card>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <CalendarDays className="h-5 w-5 text-blue-600" /> Upcoming games
            </h2>
            {visibleUpcoming.length > 0 ? (
              <ul className="mt-3 divide-y divide-slate-100">
                {visibleUpcoming.map((item) => (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <Link href={`/games/${item.game.id}`} className="text-sm font-semibold text-slate-900 hover:text-blue-600">
                        {item.game.title}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {item.game.sport} · {formatGameDate(item.game.dateTime)} · {item.game.parkName}
                      </p>
                    </div>
                    <Badge tone={item.game.status === "FULL" ? "amber" : "emerald"}>{item.game.status.replace("_", " ")}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-slate-500">No upcoming public games.</p>
            )}
          </Card>

          <Card>
            <h2 className="text-lg font-semibold text-slate-900">Recent results</h2>
            {stats.recentGames.length > 0 ? (
              <ul className="mt-3 divide-y divide-slate-100">
                {stats.recentGames.map((game) => {
                  const won = game.winningSide === "DRAW" ? null : game.winningSide && game.team ? game.winningSide === game.team : null;
                  return (
                    <li key={game.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <div>
                        <Link href={`/games/${game.id}`} className="text-sm font-semibold text-slate-900 hover:text-blue-600">
                          {game.title}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {game.sport} · {game.dateTime ? formatGameDate(game.dateTime) : ""} · {game.parkName}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {game.scoreA != null && game.scoreB != null ? (
                          <span className="text-sm font-bold text-slate-800">{game.scoreA}–{game.scoreB}</span>
                        ) : null}
                        {won === true ? <Badge tone="emerald">Win</Badge> : won === false ? <Badge tone="rose">Loss</Badge> : <Badge>Played</Badge>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-slate-500">No completed games yet.</p>
            )}
          </Card>
        </div>
      </div>
    </PageShell>
  );
}
