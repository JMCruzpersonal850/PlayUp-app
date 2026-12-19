import Link from "next/link";
import { redirect } from "next/navigation";
import { MapPin, Search } from "lucide-react";
import { Avatar, Badge, EmptyState, PageShell, PrimaryButton, SectionHeading, TextInput } from "@/components/ui";
import { parseJsonList, requireActiveUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export default async function PlayersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const viewer = await requireActiveUser();
  if (!viewer) redirect("/login?next=/players");
  const { q = "" } = await searchParams;
  const query = q.trim();

  const [blocks, users] = await Promise.all([
    prisma.block.findMany({
      where: { OR: [{ blockerId: viewer.id }, { blockedId: viewer.id }] },
      select: { blockerId: true, blockedId: true },
    }),
    prisma.user.findMany({
      where: {
        id: { not: viewer.id },
        isSuspended: false,
        onboardingCompleted: true,
        profileVisibility: "PUBLIC",
        ...(query
          ? { OR: [{ name: { contains: query } }, { city: { contains: query } }, { bio: { contains: query } }] }
          : {}),
      },
      select: {
        id: true,
        name: true,
        avatarUrl: true,
        city: true,
        state: true,
        bio: true,
        favoriteSports: true,
        subscription: { select: { status: true } },
      },
      orderBy: { name: "asc" },
      take: 60,
    }),
  ]);
  const blocked = new Set(blocks.flatMap((block) => [block.blockerId, block.blockedId]));
  const players = users.filter((user) => !blocked.has(user.id));

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Community"
        title="Find players"
        description="Browse public PlayUp profiles. Add friends to coordinate games and stay in touch."
      />
      <form method="get" className="mb-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[1fr_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <TextInput name="q" defaultValue={q} placeholder="Search by name, city, or bio..." className="pl-10" aria-label="Search players" />
        </div>
        <PrimaryButton type="submit">Search</PrimaryButton>
      </form>

      {players.length === 0 ? (
        <EmptyState title="No players found" description="Try a different name or clear your search." />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {players.map((player) => {
            const sports = parseJsonList(player.favoriteSports);
            return (
              <Link
                key={player.id}
                href={`/players/${player.id}`}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
              >
                <div className="flex items-center gap-3">
                  <Avatar name={player.name} src={player.avatarUrl} />
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 font-semibold text-slate-900">
                      {player.name}
                      {player.subscription?.status === "ACTIVE" ? <Badge tone="emerald">Pro Host</Badge> : null}
                    </p>
                    <p className="flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3 w-3" /> {player.city && player.state ? `${player.city}, ${player.state}` : "Pensacola area"}
                    </p>
                  </div>
                </div>
                {player.bio ? <p className="mt-3 line-clamp-2 text-sm text-slate-600">{player.bio}</p> : null}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {sports.slice(0, 4).map((sport) => (
                    <Badge key={sport} tone="blue">{sport}</Badge>
                  ))}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </PageShell>
  );
}
