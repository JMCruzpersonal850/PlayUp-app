import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Bell, CalendarDays, MapPin, Plus, Search, Users } from "lucide-react";
import { GameCard } from "@/components/game-card";
import { Avatar, Badge, Card, EmptyState, LinkButton, PageShell, SectionHeading } from "@/components/ui";
import { requireActiveUser } from "@/lib/api";
import { postInclude } from "@/lib/community";
import { getGames, getOpenSpots, serializeGame } from "@/lib/games";
import { getUnreadNotificationCount } from "@/lib/notify";
import { prisma } from "@/lib/prisma";
import { getSportConfig } from "@/lib/sports";

export default async function HomePage() {
  const user = await requireActiveUser();
  if (!user) redirect("/login?next=/home");
  if (!user.onboardingCompleted) redirect("/onboarding");

  const now = new Date();
  let favoriteSports: string[] = [];
  try {
    favoriteSports = JSON.parse(user.favoriteSports) as string[];
  } catch {
    favoriteSports = [];
  }

  const [publicGames, myParticipations, hosting, friendships, posts, unread] = await Promise.all([
    getGames(),
    prisma.gameParticipant.findMany({
      where: {
        userId: user.id,
        status: { in: ["JOINED", "WAITLISTED"] },
        game: { dateTime: { gte: now }, status: { in: ["OPEN", "FULL", "IN_PROGRESS"] } },
      },
      include: {
        game: {
          include: {
            host: { select: { id: true, name: true, avatarUrl: true } },
            participants: { include: { user: { select: { id: true, name: true, avatarUrl: true } } } },
            teamA: { select: { id: true, name: true } },
            teamB: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { game: { dateTime: "asc" } },
      take: 8,
    }),
    prisma.game.findMany({
      where: { hostId: user.id, dateTime: { gte: now }, status: { in: ["OPEN", "FULL", "IN_PROGRESS"] } },
      include: {
        host: { select: { id: true, name: true, avatarUrl: true } },
        participants: { include: { user: { select: { id: true, name: true, avatarUrl: true } } } },
        teamA: { select: { id: true, name: true } },
        teamB: { select: { id: true, name: true } },
      },
      orderBy: { dateTime: "asc" },
      take: 8,
    }),
    prisma.friendship.findMany({
      where: { status: "ACCEPTED", OR: [{ requesterId: user.id }, { addresseeId: user.id }] },
      select: { requesterId: true, addresseeId: true },
    }),
    prisma.communityPost.findMany({
      include: postInclude,
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
    getUnreadNotificationCount(user.id),
  ]);

  const friendIds = new Set(
    friendships.map((f) => (f.requesterId === user.id ? f.addresseeId : f.requesterId)),
  );
  const myGameIds = new Set(myParticipations.map((p) => p.gameId));
  const allMine = [...hosting, ...myParticipations.map((p) => p.game)]
    .filter((game, index, all) => all.findIndex((item) => item.id === game.id) === index)
    .sort((a, b) => a.dateTime.getTime() - b.dateTime.getTime());
  const nextGame = allMine[0] ?? null;

  const serializedPublic = publicGames.map((game) => serializeGame(game));
  const preferred = serializedPublic.filter(
    (game) => favoriteSports.includes(game.sport) || game.skillLevel === "All levels" || favoriteSports.length === 0,
  );
  const recommended = (preferred.length > 0 ? preferred : serializedPublic)
    .filter((game) => !myGameIds.has(game.id) && game.participants.every((p) => p.userId !== user.id))
    .slice(0, 6);
  const needsPlayers = serializedPublic
    .filter((game) => getOpenSpots(game) > 0 && !myGameIds.has(game.id))
    .slice(0, 6);
  const friendsGames = serializedPublic
    .filter((game) => game.participants.some((p) => friendIds.has(p.userId)) && !myGameIds.has(game.id))
    .slice(0, 3);

  return (
    <PageShell>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-medium text-blue-600">
            <MapPin className="h-4 w-4" /> {user.city}, {user.state}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Hey {user.name.split(" ")[0]}, ready to play?
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/notifications"
            className="relative rounded-full border border-slate-200 bg-white p-2.5 text-slate-600 shadow-sm hover:text-blue-600"
            aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
          >
            <Bell className="h-5 w-5" />
            {unread > 0 ? (
              <span className="absolute -right-1 -top-1 inline-flex min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-4 text-white">
                {unread > 99 ? "99+" : unread}
              </span>
            ) : null}
          </Link>
          <Link
            href="/games"
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm hover:border-blue-300"
          >
            <Search className="h-4 w-4" /> Find games
          </Link>
          <LinkButton href="/games/new" variant="host" className="hidden sm:inline-flex">
            <Plus className="h-4 w-4" /> Host
          </LinkButton>
        </div>
      </div>

      <div className="mb-8 flex gap-2 overflow-x-auto pb-1">
        <Link
          href="/games"
          className="shrink-0 rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white"
        >
          All sports
        </Link>
        {favoriteSports.map((sport) => (
          <Link
            key={sport}
            href={`/games?sport=${encodeURIComponent(sport)}`}
            className="shrink-0 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700"
          >
            {getSportConfig(sport).icon} {sport}
          </Link>
        ))}
        <Link
          href="/parks"
          className="shrink-0 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700"
        >
          Parks
        </Link>
      </div>

      {nextGame ? (
        <section className="mb-10 overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 via-blue-600 to-blue-800 p-6 text-white shadow-lg sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-xl">
              <Badge className="bg-white/15 text-white">
                {nextGame.hostId === user.id ? "You're hosting" : "Your next game"}
              </Badge>
              <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{nextGame.title}</h2>
              <div className="mt-3 space-y-1.5 text-sm text-blue-100">
                <p className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4" />
                  {new Date(nextGame.dateTime).toLocaleString("en-US", {
                    timeZone: "America/Chicago",
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}{" "}
                  Central
                </p>
                <p className="flex items-center gap-2">
                  <MapPin className="h-4 w-4" /> {nextGame.parkName ?? nextGame.location}
                </p>
                <p className="flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  {nextGame.participants.filter((p) => p.status === "JOINED").length}/{nextGame.maxPlayers} players
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Link
                href={`/games/${nextGame.id}`}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-blue-700 shadow-sm hover:bg-blue-50"
              >
                View game <ArrowRight className="h-4 w-4" />
              </Link>
              {nextGame.hostId === user.id ? (
                <Link
                  href={`/games/${nextGame.id}/manage`}
                  className="inline-flex items-center justify-center rounded-full border border-white/40 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
                >
                  Manage game day
                </Link>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      <div className="space-y-12">
        <section>
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">Recommended for you</h2>
              <p className="mt-1 text-sm text-slate-600">
                Based on your favorite sports: {favoriteSports.join(", ") || "add favorites in your profile"}.
              </p>
            </div>
            <Link href="/games" className="shrink-0 text-sm font-semibold text-blue-600 hover:text-blue-700">
              See all
            </Link>
          </div>
          {recommended.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {recommended.map((game) => (
                <GameCard key={game.id} game={game} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No public games to recommend right now"
              description="Try browsing all sports near you, or host the game you want to play."
              action={<LinkButton href="/games/new" variant="host">Host a game</LinkButton>}
            />
          )}
        </section>

        {allMine.length > 0 ? (
          <section>
            <SectionHeading title="Your upcoming games" description="Games you're hosting or playing in." />
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {allMine.map((game) => (
                <GameCard key={game.id} game={serializeGame(game)} showShare={false} />
              ))}
            </div>
          </section>
        ) : null}

        <section>
          <SectionHeading
            title="Needs players"
            description="Open spots on games near you. Grab a spot before they fill."
          />
          {needsPlayers.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {needsPlayers.map((game) => (
                <GameCard key={game.id} game={game} showShare={false} />
              ))}
            </div>
          ) : (
            <EmptyState title="No open games right now" description="Check back soon or host something yourself." />
          )}
        </section>

        {friendsGames.length > 0 ? (
          <section>
            <SectionHeading title="Friends are playing" description="Games with people on your friends list." />
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {friendsGames.map((game) => (
                <GameCard key={game.id} game={game} showShare={false} />
              ))}
            </div>
          </section>
        ) : null}

        <section>
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">Community activity</h2>
              <p className="mt-1 text-sm text-slate-600">Recent posts from players in your area.</p>
            </div>
            <Link href="/community" className="shrink-0 text-sm font-semibold text-blue-600 hover:text-blue-700">
              Open feed
            </Link>
          </div>
          {posts.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-3">
              {posts.map((post) => (
                <Card key={post.id} className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <Avatar name={post.user.name} src={post.user.avatarUrl} size="sm" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{post.user.name}</p>
                      <p className="text-xs text-slate-500">
                        {post.sport ? `${post.sport} · ` : ""}
                        {new Date(post.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </p>
                    </div>
                  </div>
                  <p className="line-clamp-4 text-sm text-slate-700">{post.body}</p>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState
              title="Nothing here yet"
              description="Be the first to share a pickup update with the PlayUp community."
              action={<LinkButton href="/community">Open community</LinkButton>}
            />
          )}
        </section>
      </div>
    </PageShell>
  );
}
