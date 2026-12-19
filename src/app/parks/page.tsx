import Link from "next/link";
import { ArrowRight, MapPin, Search, Trees } from "lucide-react";
import { Badge, EmptyState, PageShell, SectionHeading, TextInput, PrimaryButton } from "@/components/ui";
import { listParkRecords } from "@/lib/parks-server";
import { SPORTS } from "@/lib/constants";

export const metadata = { title: "Parks & Courts" };

export default async function ParksPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sport?: string }>;
}) {
  const { q = "", sport = "" } = await searchParams;
  const parks = await listParkRecords({ q, sport });

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Venues"
        title="Pensacola parks & courts"
        description="Find a public park with the right courts or fields. Opening a park shows its details and upcoming games, and lets you host there."
      />

      <form className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[1fr_auto]" method="get">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <TextInput name="q" defaultValue={q} placeholder="Search by park name or address..." className="pl-10" aria-label="Search parks" />
        </div>
        {sport ? <input type="hidden" name="sport" value={sport} /> : null}
        <PrimaryButton type="submit">Search parks</PrimaryButton>
      </form>

      <div className="mb-8 flex gap-2 overflow-x-auto pb-2">
        <Link
          href={`/parks${q ? `?q=${encodeURIComponent(q)}` : ""}`}
          className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${
            !sport ? "bg-blue-600 text-white" : "border border-slate-200 bg-white text-slate-700 hover:border-blue-300"
          }`}
        >
          All sports
        </Link>
        {SPORTS.map((item) => {
          const params = new URLSearchParams();
          if (q) params.set("q", q);
          params.set("sport", item);
          return (
            <Link
              key={item}
              href={`/parks?${params.toString()}`}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${
                sport === item ? "bg-blue-600 text-white" : "border border-slate-200 bg-white text-slate-700 hover:border-blue-300"
              }`}
            >
              {item}
            </Link>
          );
        })}
      </div>

      <p className="mb-4 text-sm text-slate-600">
        {parks.length} park{parks.length === 1 ? "" : "s"} found
        {sport ? ` with ${sport} courts or fields` : ""}.
      </p>

      {parks.length === 0 ? (
        <EmptyState title="No parks match" description="Try a different sport or search term." />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {parks.map((park) => (
            <article key={park.id} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="relative flex h-36 items-center justify-center overflow-hidden bg-gradient-to-br from-blue-100 via-blue-50 to-emerald-50">
                {park.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={park.photoUrl} alt={park.name} className="h-full w-full object-cover" />
                ) : (
                  <Trees className="h-10 w-10 text-blue-300" />
                )}
                <span className="absolute left-3 top-3"><Badge tone="blue">{park.city}, {park.state}</Badge></span>
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h2 className="text-lg font-semibold text-slate-900">{park.name}</h2>
                <p className="mt-1 flex items-start gap-1.5 text-sm text-slate-600">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  {park.address}
                </p>
                {park.hours ? <p className="mt-1 text-xs text-slate-500">Hours: {park.hours}</p> : null}
                <div className="mt-3 flex flex-1 flex-wrap content-start gap-1.5">
                  {park.sports.slice(0, 5).map((item) => (
                    <Badge key={item} tone={item === sport ? "blue" : "slate"}>{item}</Badge>
                  ))}
                </div>
                <Link
                  href={`/parks/${park.slug}`}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700"
                >
                  Park details & games <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </PageShell>
  );
}
