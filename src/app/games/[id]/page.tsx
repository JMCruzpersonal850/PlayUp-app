import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  MapPin,
  Pencil,
  Settings2,
  ShieldCheck,
  Ticket,
  Trophy,
  Users,
} from "lucide-react";
import { CancelGameButton } from "@/components/cancel-game-button";
import { ChatPanel } from "@/components/chat-panel";
import { InviteActions, InvitePlayers } from "@/components/invite-players";
import { JoinGameButton } from "@/components/join-game-button";
import { ReportButton } from "@/components/report-button";
import { ShareButton } from "@/components/share-button";
import { Avatar, Badge, Card, PageShell } from "@/components/ui";
import { getSessionUser } from "@/lib/auth";
import { getGameById, getOpenSpots, getWaitlistedParticipants } from "@/lib/games";
import { prisma } from "@/lib/prisma";
import { getSportConfig } from "@/lib/sports";
import { formatGameDate, formatRelativeDate, isPastDate } from "@/lib/time";

export default async function GameDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [game, session] = await Promise.all([getGameById(id), getSessionUser()]);
  if (!game) notFound();

  const viewerId = session?.id ?? null;
  const isHost = viewerId === game.hostId;
  const myParticipation = game.participants.find((p) => p.userId === viewerId);
  const isJoined = myParticipation?.status === "JOINED";
  const isWaitlisted = myParticipation?.status === "WAITLISTED";
  const isMember = Boolean(myParticipation || isHost);
  const canViewPrivate = !game.isPrivate || isMember;
  if (!canViewPrivate) notFound();

  const joined = game.participants.filter((p) => p.status === "JOINED");
  const waitlisted = getWaitlistedParticipants(game.participants);
  const openSpots = getOpenSpots(game);
  const config = getSportConfig(game.sport);
  const closed = ["CANCELLED", "COMPLETED"].includes(game.status) || isPastDate(game.dateTime);
  const teamsAssigned = joined.some((p) => p.team);
  const live = ["OPEN", "FULL"].includes(game.status);

  const [messages, pendingInvite, friendships] = await Promise.all([
    isMember
      ? prisma.gameMessage.findMany({
          where: { gameId: id },
          include: { user: { select: { id: true, name: true, avatarUrl: true } } },
          orderBy: { createdAt: "asc" },
          take: 100,
        })
      : Promise.resolve([]),
    viewerId
      ? prisma.gameInvite.findFirst({
          where: { gameId: id, inviteeId: viewerId, status: "PENDING" },
        })
      : Promise.resolve(null),
    viewerId
      ? prisma.friendship.findMany({
          where: { status: "ACCEPTED", OR: [{ requesterId: viewerId }, { addresseeId: viewerId }] },
          include: {
            requester: { select: { id: true, name: true, avatarUrl: true } },
            addressee: { select: { id: true, name: true, avatarUrl: true } },
          },
        })
      : Promise.resolve([]),
  ]);

  const friendOptions = friendships
    .map((friendship) =>
      friendship.requesterId === viewerId ? friendship.addressee : friendship.requester,
    )
    .filter((friend) => !joined.some((p) => p.userId === friend.id));

  const scoreA = game.scoreA;
  const scoreB = game.scoreB;
  const showScore = game.status === "COMPLETED" && (scoreA != null || scoreB != null || game.winningSide);

  return (
    <PageShell>
      <Link href="/games" className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-700">
        <ArrowLeft className="h-4 w-4" /> Discover games
      </Link>

      <div className="grid gap-8 lg:grid-cols-[1.4fr_0.8fr]">
        <div className="space-y-6">
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="blue">{game.sport} · {game.format}</Badge>
              <Badge>{game.skillLevel}</Badge>
              {game.isPrivate ? <Badge tone="amber">Private · invite only</Badge> : null}
              {game.status === "CANCELLED" ? (
                <Badge tone="rose">Cancelled</Badge>
              ) : game.status === "COMPLETED" ? (
                <Badge tone="emerald">Final</Badge>
              ) : game.status === "IN_PROGRESS" ? (
                <Badge tone="emerald">In progress</Badge>
              ) : openSpots === 0 ? (
                <Badge tone="amber">Full · waitlist open</Badge>
              ) : (
                <Badge tone="emerald">{openSpots} spot{openSpots === 1 ? "" : "s"} left</Badge>
              )}
              {game.recurringRule !== "NONE" ? <Badge>Repeats {game.recurringRule.toLowerCase()}</Badge> : null}
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{game.title}</h1>
            {game.description ? <p className="mt-3 max-w-2xl leading-7 text-slate-600">{game.description}</p> : null}

            {showScore ? (
              <div className="mt-6 rounded-2xl bg-slate-900 p-5 text-white">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-300">
                  <Trophy className="h-4 w-4" /> Final result {game.resultsPublishedAt ? "· published" : "· pending host publish"}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-4 text-2xl font-bold">
                  <span>{game.teamA?.name ?? "Team A"} {scoreA ?? "–"}</span>
                  <span className="text-slate-400">vs</span>
                  <span>{game.teamB?.name ?? "Team B"} {scoreB ?? "–"}</span>
                </div>
                {game.winningSide ? (
                  <p className="mt-2 text-sm text-blue-200">
                    {game.winningSide === "DRAW" ? "Draw" : `${game.winningSide === "A" ? game.teamA?.name ?? "Team A" : game.teamB?.name ?? "Team B"} won`}
                  </p>
                ) : null}
                <Link href="/results" className="mt-3 inline-flex text-sm font-semibold text-blue-300 hover:text-blue-200">
                  See all results
                </Link>
              </div>
            ) : null}

            <div className="mt-7 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="flex items-center gap-2 text-sm text-slate-500"><CalendarDays className="h-4 w-4" /> When</p>
                <p className="mt-1.5 font-semibold text-slate-900">{formatGameDate(game.dateTime)}</p>
                <p className="mt-1 text-sm text-slate-500">{formatRelativeDate(game.dateTime)} · {game.durationMinutes} minutes</p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="flex items-center gap-2 text-sm text-slate-500"><MapPin className="h-4 w-4" /> Where</p>
                <p className="mt-1.5 font-semibold text-slate-900">{game.parkName ?? game.location}</p>
                {game.address ? <p className="mt-1 text-sm text-slate-500">{game.address}</p> : null}
                <div className="mt-2 flex flex-wrap gap-3 text-sm font-medium">
                  {game.parkId ? (
                    <Link href={`/parks/${game.parkId}`} className="text-blue-600 hover:underline">Park details</Link>
                  ) : null}
                  {game.latitude != null && game.longitude != null ? (
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${game.latitude},${game.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-600 hover:underline"
                    >
                      Directions
                    </a>
                  ) : null}
                </div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="flex items-center gap-2 text-sm text-slate-500"><Users className="h-4 w-4" /> Roster & ages</p>
                <p className="mt-1.5 font-semibold text-slate-900">{joined.length}/{game.maxPlayers} players · min {game.minPlayers}</p>
                <p className="mt-1 text-sm text-slate-500">Ages {game.ageMin}–{game.ageMax} · {game.skillLevel}</p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="flex items-center gap-2 text-sm text-slate-500"><Clock className="h-4 w-4" /> Good to know</p>
                <p className="mt-1.5 text-sm text-slate-700">{game.equipment || "No equipment listed."}</p>
                {game.meetingPoint ? <p className="mt-1 text-sm text-slate-500">Meet at: {game.meetingPoint}</p> : null}
                {game.parkingInfo ? <p className="mt-1 text-sm text-slate-500">Parking: {game.parkingInfo}</p> : null}
              </div>
            </div>

            {game.rules ? (
              <div className="mt-5 rounded-2xl border border-slate-200 p-4">
                <h2 className="text-sm font-semibold text-slate-900">House rules</h2>
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-slate-600">{game.rules}</p>
              </div>
            ) : null}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-slate-900">Roster ({joined.length})</h2>
              <span className="text-xs text-slate-500">{teamsAssigned ? "Teams assigned" : "Teams set by host"}</span>
            </div>

            {teamsAssigned ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {(["A", "B"] as const).map((side) => {
                  const sidePlayers = joined.filter((p) => p.team === side);
                  return (
                    <div key={side} className="rounded-xl border border-slate-200 p-4">
                      <p className="mb-3 text-sm font-semibold text-slate-900">
                        {side === "A" ? game.teamA?.name ?? "Team A" : game.teamB?.name ?? "Team B"}{" "}
                        <span className="font-normal text-slate-500">({sidePlayers.length})</span>
                      </p>
                      <ul className="space-y-2">
                        {sidePlayers.map((participant) => (
                          <li key={participant.id} className="flex items-center gap-2">
                            <Avatar name={participant.user.name} src={participant.user.avatarUrl} size="sm" />
                            <Link href={`/players/${participant.userId}`} className="text-sm font-medium text-slate-800 hover:text-blue-600">
                              {participant.user.name}
                            </Link>
                            {participant.userId === game.hostId ? <Badge tone="emerald">Host</Badge> : null}
                          </li>
                        ))}
                        {sidePlayers.length === 0 ? <li className="text-sm text-slate-500">No players assigned yet.</li> : null}
                      </ul>
                    </div>
                  );
                })}
                {joined.some((p) => !p.team) ? (
                  <div className="rounded-xl border border-dashed border-slate-300 p-4 sm:col-span-2">
                    <p className="mb-2 text-sm font-semibold text-slate-700">Unassigned</p>
                    <div className="flex flex-wrap gap-2">
                      {joined.filter((p) => !p.team).map((participant) => (
                        <span key={participant.id} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                          <Avatar name={participant.user.name} src={participant.user.avatarUrl} size="sm" />
                          {participant.user.name}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-slate-100">
                {joined.map((participant) => (
                  <li key={participant.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={participant.user.name} src={participant.user.avatarUrl} size="sm" />
                      <div>
                        <Link href={`/players/${participant.userId}`} className="text-sm font-semibold text-slate-900 hover:text-blue-600">
                          {participant.user.name}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {participant.user.city ? `${participant.user.city}${participant.user.state ? `, ${participant.user.state}` : ""}` : "PlayUp player"}
                        </p>
                      </div>
                    </div>
                    {participant.userId === game.hostId ? <Badge tone="emerald">Host</Badge> : null}
                  </li>
                ))}
              </ul>
            )}
            {joined.length === 0 ? <p className="mt-3 text-sm text-slate-500">No players have joined yet.</p> : null}
          </section>

          {isMember ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-lg font-semibold text-slate-900">Game chat</h2>
              <p className="mb-4 mt-1 text-sm text-slate-600">Coordinate logistics with everyone in this game.</p>
              <ChatPanel
                endpoint={`/api/games/${game.id}/messages`}
                initialMessages={messages.map((message) => ({
                  id: message.id,
                  body: message.body,
                  createdAt: message.createdAt.toISOString(),
                  user: message.user,
                }))}
                canSend={game.status !== "CANCELLED"}
                placeholder="Message the game..."
              />
            </section>
          ) : null}
        </div>

        <aside className="space-y-5">
          <Card>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Hosted by</p>
            <div className="mt-2 flex items-center gap-3">
              <Avatar name={game.host.name} src={game.host.avatarUrl} size="md" />
              <div>
                <Link href={`/players/${game.hostId}`} className="font-semibold text-slate-900 hover:text-blue-600">
                  {game.host.name}
                </Link>
                {game.host.location ? <p className="text-sm text-slate-500">{game.host.location}</p> : null}
              </div>
            </div>

            <div className="mt-5 space-y-2">
              {session && pendingInvite && !isMember ? (
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-3">
                  <p className="mb-2 text-sm font-medium text-blue-900">You&apos;ve been invited to this game.</p>
                  <InviteActions inviteId={pendingInvite.id} gameId={game.id} />
                </div>
              ) : null}
              {session ? (
                <JoinGameButton
                  gameId={game.id}
                  isJoined={isJoined}
                  isWaitlisted={isWaitlisted}
                  isHost={isHost}
                  isFull={openSpots === 0}
                  closed={closed && !(isJoined || isWaitlisted)}
                />
              ) : (
                <Link
                  href={`/login?next=/games/${game.id}`}
                  className="inline-flex w-full items-center justify-center rounded-full bg-blue-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700"
                >
                  Sign in to join
                </Link>
              )}
              {!session ? (
                <p className="text-center text-xs text-slate-500">
                  New here? <Link href={`/register?next=/games/${game.id}`} className="font-semibold text-blue-600">Create a free account</Link>
                </p>
              ) : null}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <ShareButton path={`/games/${game.id}`} title={game.title} />
              {session ? <ReportButton targetType="GAME" targetId={game.id} /> : null}
            </div>
          </Card>

          {isHost ? (
            <Card className="space-y-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Host tools</p>
                <p className="mt-1 text-sm text-slate-600">Run game day and keep players informed.</p>
              </div>
              <Link
                href={`/games/${game.id}/manage`}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-600"
              >
                <Settings2 className="h-4 w-4" /> Manage game day
              </Link>
              {!["COMPLETED", "CANCELLED"].includes(game.status) ? (
                <Link
                  href={`/games/${game.id}/edit`}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Pencil className="h-4 w-4" /> Edit game details
                </Link>
              ) : null}
              {game.status !== "CANCELLED" && game.status !== "COMPLETED" ? (
                <CancelGameButton gameId={game.id} />
              ) : null}
            </Card>
          ) : null}

          {waitlisted.length > 0 && (isHost || isMember) ? (
            <Card>
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Ticket className="h-4 w-4 text-amber-500" /> Waiting list ({waitlisted.length})
              </p>
              <ol className="mt-3 space-y-2">
                {waitlisted.map((participant, index) => (
                  <li key={participant.id} className="flex items-center gap-2 text-sm text-slate-700">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-700">{index + 1}</span>
                    {participant.user.name}
                    {participant.userId === viewerId ? <span className="text-xs text-slate-500">(you)</span> : null}
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-xs text-slate-500">
                Waitlisted players are promoted automatically in order when someone leaves.
              </p>
            </Card>
          ) : null}

          {session && live && (isHost || isJoined) ? (
            <Card>
              <p className="text-sm font-semibold text-slate-900">Fill the roster</p>
              <p className="mb-3 mt-1 text-xs text-slate-500">
                Invite friends or search for players. {openSpots > 0 ? `${openSpots} spot${openSpots === 1 ? "" : "s"} open.` : "The game is full, so invitees join the waitlist."}
              </p>
              <InvitePlayers gameId={game.id} friends={friendOptions} />
            </Card>
          ) : null}

          <Card className="bg-slate-50">
            <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-blue-600" /> Play safe
            </p>
            <p className="mt-1.5 text-xs leading-5 text-slate-600">
              Meet at public parks, tell a friend where you&apos;re playing, and report anything that feels off.
            </p>
            <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold">
              <Link href="/safety" className="text-blue-600 hover:underline">Safety tips</Link>
              <Link href="/help" className="text-blue-600 hover:underline">Get help</Link>
            </div>
          </Card>
        </aside>
      </div>
    </PageShell>
  );
}
