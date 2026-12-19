import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock, ExternalLink, MapPin, Plus, Trees } from "lucide-react";
import { GameCard } from "@/components/game-card";
import { Badge, EmptyState, LinkButton, PageShell } from "@/components/ui";
import { getUpcomingGamesForPark, serializeGame } from "@/lib/games";
import { getParkRecord } from "@/lib/parks-server";

type ParkPageProps = { params: Promise<{ parkId: string }> };

export default async function ParkDetailPage({ params }: ParkPageProps) {
  const { parkId } = await params;
  const park = await getParkRecord(parkId);
  if (!park) notFound();

  const games = (await getUpcomingGamesForPark(park.id)).map((game) => serializeGame(game));
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${park.latitude},${park.longitude}`;
  const searchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${park.name}, ${park.city}, ${park.state}`)}`;

  return (
    <PageShell>
      <Link href="/parks" className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-700">
        <ArrowLeft className="h-4 w-4" /> All parks
      </Link>

      <div className="grid gap-8 lg:grid-cols-[1.35fr_0.65fr]">
        <div className="space-y-6">
          <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="relative flex h-56 items-center justify-center bg-gradient-to-br from-blue-100 via-blue-50 to-emerald-100 sm:h-72">
              {park.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={park.photoUrl} alt={park.name} className="h-full w-full object-cover" />
              ) : (
                <div className="text-center">
                  <Trees className="mx-auto h-12 w-12 text-blue-300" />
                  <p className="mt-2 text-xs font-medium text-slate-500">Public park · photo coming soon</p>
                </div>
              )}
              <span className="absolute left-4 top-4"><Badge tone="blue">{park.city}, {park.state}</Badge></span>
            </div>
            <div className="p-6">
              <h1 className="text-3xl font-bold tracking-tight text-slate-900">{park.name}</h1>
              <p className="mt-2 flex items-start gap-2 text-slate-600">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" /> {park.address}
              </p>
              {park.description ? <p className="mt-4 leading-7 text-slate-700">{park.description}</p> : null}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-slate-900">Upcoming games here</h2>
            {games.length > 0 ? (
              <div className="mt-4 grid gap-5 md:grid-cols-2">
                {games.map((game) => (
                  <GameCard key={game.id} game={game} showShare={false} />
                ))}
              </div>
            ) : (
              <div className="mt-4">
                <EmptyState
                  title="No public games scheduled here yet"
                  description="Be the first to host a pickup game at this park."
                  action={<LinkButton href={`/games/new?park=${park.id}`} variant="host"><Plus className="h-4 w-4" /> Host at this park</LinkButton>}
                />
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="relative h-48 bg-gradient-to-br from-blue-50 via-white to-emerald-50">
              <div className="absolute inset-0 opacity-50 [background-image:linear-gradient(#e2e8f0_1px,transparent_1px),linear-gradient(90deg,#e2e8f0_1px,transparent_1px)] [background-size:28px_28px]" />
              <span className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-full items-center justify-center rounded-full bg-blue-600 text-white shadow-lg ring-4 ring-blue-200">
                <MapPin className="h-5 w-5" />
              </span>
              <span className="absolute bottom-2 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-medium text-slate-500">
                {park.latitude.toFixed(4)}, {park.longitude.toFixed(4)} · schematic preview
              </span>
            </div>
            <div className="flex flex-wrap gap-2 p-4">
              <a href={directionsUrl} target="_blank" rel="noreferrer" className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
                Directions <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a href={searchUrl} target="_blank" rel="noreferrer" className="inline-flex flex-1 items-center justify-center rounded-full border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                View on Google
              </a>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">Good to know</h2>
            <dl className="mt-3 space-y-3 text-sm">
              <div>
                <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500"><Clock className="h-3.5 w-3.5" /> Hours</dt>
                <dd className="mt-1 text-slate-700">{park.hours ?? "Call the city parks office to confirm hours."}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Parking</dt>
                <dd className="mt-1 text-slate-700">{park.parkingInfo ?? "Street and lot parking varies; check posted signs."}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Available for</dt>
                <dd className="mt-1.5 flex flex-wrap gap-1.5">
                  {park.sports.map((sport) => <Badge key={sport} tone="blue">{sport}</Badge>)}
                </dd>
              </div>
              {park.amenities.length > 0 ? (
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Amenities</dt>
                  <dd className="mt-1.5 flex flex-wrap gap-1.5">
                    {park.amenities.map((item) => <Badge key={item}>{item}</Badge>)}
                  </dd>
                </div>
              ) : null}
            </dl>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900"><CalendarDays className="h-4 w-4 text-emerald-600" /> Host here</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Pro Hosts can publish a public or private game at this park in a few taps. Players nearby get notified.
            </p>
            <LinkButton href={`/games/new?park=${park.id}`} variant="host" className="mt-4 w-full">
              <Plus className="h-4 w-4" /> Create game here
            </LinkButton>
            <p className="mt-2 text-xs text-slate-500">Hosting requires PlayUp Pro. <Link href="/pro" className="font-semibold text-blue-600">See plans</Link></p>
          </section>
        </aside>
      </div>
    </PageShell>
  );
}
