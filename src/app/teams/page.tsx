import Link from "next/link";
import { redirect } from "next/navigation";
import { Users } from "lucide-react";
import { CreateTeamForm, JoinTeamButton } from "@/components/teams-client";
import { Avatar, Badge, Card, EmptyState, PageShell, SectionHeading } from "@/components/ui";
import { isActivePro, parseJsonList, requireActiveUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { SPORTS } from "@/lib/constants";

export default async function TeamsPage({
  searchParams,
}: {
  searchParams: Promise<{ sport?: string; mine?: string }>;
}) {
  const user = await requireActiveUser();
  if (!user) redirect("/login?next=/teams");
  if (!user.onboardingCompleted) redirect("/onboarding");

  const { sport = "", mine = "" } = await searchParams;
  const pro = isActivePro(user);

  const teams = await prisma.team.findMany({
    where: {
      ...(SPORTS.includes(sport as (typeof SPORTS)[number]) ? { sport } : {}),
      ...(mine === "true" ? { members: { some: { userId: user.id, status: "ACTIVE" } } } : {}),
    },
    include: {
      captain: { select: { id: true, name: true, avatarUrl: true } },
      members: { where: { status: "ACTIVE" }, select: { id: true, userId: true } },
      _count: { select: { members: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 60,
  });

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Teams"
        title="Teams & crews"
        description="Organize a regular roster, chat with your team, and track results together. Anyone can join an open team; Pro Host captains and co-captains manage rosters and invites."
      />

      <div className="grid gap-8 lg:grid-cols-[1.4fr_0.6fr]">
        <div>
          <div className="mb-5 flex flex-wrap gap-2">
            <Link
              href="/teams"
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${!sport && mine !== "true" ? "bg-blue-600 text-white" : "border border-slate-200 bg-white text-slate-700 hover:border-blue-300"}`}
            >
              All teams
            </Link>
            <Link
              href="/teams?mine=true"
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${mine === "true" && !sport ? "bg-blue-600 text-white" : "border border-slate-200 bg-white text-slate-700 hover:border-blue-300"}`}
            >
              My teams
            </Link>
            {SPORTS.slice(0, 6).map((item) => {
              const params = new URLSearchParams();
              params.set("sport", item);
              if (mine === "true") params.set("mine", "true");
              return (
                <Link
                  key={item}
                  href={`/teams?${params.toString()}`}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium ${sport === item ? "bg-blue-600 text-white" : "border border-slate-200 bg-white text-slate-700 hover:border-blue-300"}`}
                >
                  {item}
                </Link>
              );
            })}
          </div>

          {teams.length === 0 ? (
            <EmptyState
              title={mine === "true" ? "You're not on a team yet" : "No teams yet"}
              description={
                pro
                  ? "Create the first team for your sport and invite your regulars."
                  : "Join an open team or upgrade to Pro Host to create and manage your own team."
              }
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {teams.map((team) => {
                const joined = team.members.some((member) => member.userId === user.id);
                const invited =
                  !joined &&
                  team.members.length < 100 &&
                  false;
                return (
                  <article key={team.id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                    <div className="flex items-start gap-3">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-blue-50 text-lg font-bold text-blue-600">
                        {team.logoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={team.logoUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          team.name.slice(0, 1).toUpperCase()
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link href={`/teams/${team.id}`} className="block truncate font-semibold text-slate-900 hover:text-blue-600">
                          {team.name}
                        </Link>
                        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                          <Badge tone="blue">{team.sport}</Badge>
                          <span className="inline-flex items-center gap-1">
                            <Users className="h-3 w-3" /> {team.members.length} member{team.members.length === 1 ? "" : "s"}
                          </span>
                        </p>
                      </div>
                    </div>
                    {team.description ? <p className="mt-3 line-clamp-2 text-sm text-slate-600">{team.description}</p> : null}
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <span className="flex items-center gap-2 text-xs text-slate-500">
                        <Avatar name={team.captain.name} src={team.captain.avatarUrl} size="sm" />
                        Capt. {team.captain.name}
                      </span>
                      {joined ? (
                        <Link href={`/teams/${team.id}`} className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100">
                          Open team
                        </Link>
                      ) : (
                        <JoinTeamButton teamId={team.id} invited={invited} />
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>

        <aside className="space-y-5">
          {pro ? (
            <Card>
              <h2 className="text-lg font-semibold text-slate-900">Create a team</h2>
              <p className="mb-4 mt-1 text-sm text-slate-600">You&apos;re a Pro Host, so you can create teams and manage rosters.</p>
              <CreateTeamForm />
            </Card>
          ) : (
            <Card className="border-emerald-200 bg-emerald-50/60">
              <h2 className="text-lg font-semibold text-slate-900">Create your own team</h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Pro Host captains can create teams, invite players, assign co-captains, and use team chat and stats.
              </p>
              <Link href="/pro" className="mt-4 inline-flex rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-600">
                See Pro Host plans
              </Link>
            </Card>
          )}
          <Card>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Your teams</h2>
            <p className="mt-2 text-sm text-slate-600">
              Active memberships: {teams.filter((team) => team.members.some((m) => m.userId === user.id)).length} in this view
            </p>
            <p className="mt-1 text-xs text-slate-500">{parseJsonList(user.favoriteSports).join(", ") || "Add favorite sports to get matched."}</p>
          </Card>
        </aside>
      </div>
    </PageShell>
  );
}
