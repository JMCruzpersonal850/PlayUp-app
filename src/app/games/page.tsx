import Link from "next/link";
import { Suspense } from "react";
import { Map, LayoutGrid } from "lucide-react";
import { GameCard } from "@/components/game-card";
import { GameFilters } from "@/components/game-filters";
import { Badge, EmptyState, PageShell, SectionHeading } from "@/components/ui";
import { getGames, serializeGame, type GameFilters as GameFilterValues } from "@/lib/games";
import { listParkRecords } from "@/lib/parks-server";
import { SPORTS } from "@/lib/constants";
import { getSportFormats } from "@/lib/sports";

type GamesPageProps = {
  searchParams: Promise<Record<string, string | undefined>>;
};

export default async function GamesPage({ searchParams }: GamesPageProps) {
  const params = await searchParams;
  const filters: GameFilterValues = {
    sport: params.sport,
    location: params.location,
    q: params.q,
    parkId: params.parkId,
    skillLevel: params.skillLevel,
    format: params.format,
    date: params.date,
    timeOfDay: params.timeOfDay,
    available: params.available,
    age: params.age,
    maxDistance: params.maxDistance,
    lat: params.lat,
    lng: params.lng,
  };
  const view = params.view === "map" ? "map" : "list";

  const [games, parks] = await Promise.all([getGames(filters), listParkRecords()]);
  const serialized = games.map((game) => serializeGame(game));

  const baseParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value && key !== "view") baseParams.set(key, value);
  }
  const toggleParams = new URLSearchParams(baseParams);
  if (view === "list") toggleParams.set("view", "map");
  const toggleHref = `/games?${toggleParams.toString()}`;

  const located = serialized.filter((game) => game.latitude != null && game.longitude != null);
  const lats = located.map((game) => game.latitude as number);
  const lngs = located.map((game) => game.longitude as number);
  const minLat = Math.min(...(lats.length ? lats : [30.3]));
  const maxLat = Math.max(...(lats.length ? lats : [30.55]));
  const minLng = Math.min(...(lngs.length ? lngs : [-87.4]));
  const maxLng = Math.max(...(lngs.length ? lngs : [-87.05]));

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Discover"
        title="Find a game near you"
        description="Upcoming public pickup games in Pensacola. Filter by sport, park, date, skill, age, distance, and more."
        action={
          <Link
            href={toggleHref}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:border-blue-300 hover:text-blue-700"
          >
            {view === "list" ? <Map className="h-4 w-4" /> : <LayoutGrid className="h-4 w-4" />}
            {view === "list" ? "Map view" : "List view"}
          </Link>
        }
      />

      <Suspense fallback={<div className="h-48 rounded-2xl bg-white shadow-sm" />}>
        <GameFilters
          parks={parks.map((park) => ({ id: park.id, name: park.name }))}
          formats={SPORTS.map((sport) => ({ name: sport, formats: getSportFormats(sport) }))}
        />
      </Suspense>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        <Badge tone="blue">{serialized.length} upcoming game{serialized.length === 1 ? "" : "s"}</Badge>
        {params.sport ? <Badge>{params.sport}</Badge> : null}
        {params.available === "true" ? <Badge tone="emerald">Open spots only</Badge> : null}
        {params.date ? <Badge>Date: {params.date}</Badge> : null}
      </div>

      {view === "map" ? (
        <div className="mt-6">
          <div
            className="relative h-[440px] overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-blue-50 via-white to-emerald-50 shadow-sm"
            role="img"
            aria-label="Map preview of matching games"
          >
            <div className="absolute inset-0 opacity-40 [background-image:linear-gradient(#e2e8f0_1px,transparent_1px),linear-gradient(90deg,#e2e8f0_1px,transparent_1px)] [background-size:36px_36px]" />
            {serialized.map((game, index) => {
              const lat = game.latitude ?? 30.4383;
              const lng = game.longitude ?? -87.2169;
              const left = maxLng === minLng ? 50 : ((lng - minLng) / (maxLng - minLng)) * 84 + 8;
              const top = maxLat === minLat ? 50 : ((maxLat - lat) / (maxLat - minLat)) * 76 + 10;
              return (
                <Link
                  key={game.id}
                  href={`/games/${game.id}`}
                  style={{ left: `${left}%`, top: `${top}%` }}
                  className="absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-blue-600 px-2.5 py-1.5 text-xs font-bold text-white shadow-lg transition hover:scale-110 hover:bg-blue-700"
                  title={`${game.title} · ${game.parkName ?? game.location}`}
                >
                  {index + 1}
                </Link>
              );
            })}
            <span className="absolute bottom-3 left-4 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-slate-600 shadow-sm">
              Schematic map preview · tap a numbered pin to open the game
            </span>
          </div>
          <div className="mt-4 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {serialized.map((game, index) => (
              <div key={game.id} className="relative">
                <span className="absolute -left-1 -top-1 z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-blue-600 text-xs font-bold text-white shadow">
                  {index + 1}
                </span>
                <GameCard game={game} showShare={false} />
              </div>
            ))}
          </div>
        </div>
      ) : serialized.length > 0 ? (
        <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {serialized.map((game) => (
            <GameCard key={game.id} game={game} showShare={false} />
          ))}
        </div>
      ) : (
        <div className="mt-6">
          <EmptyState
            title="No games match your filters"
            description="Try clearing a filter or searching a different date. You can also host the first game at your favorite park."
            action={
              <Link
                href="/games/new"
                className="inline-flex rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600"
              >
                Host a game
              </Link>
            }
          />
        </div>
      )}
    </PageShell>
  );
}
