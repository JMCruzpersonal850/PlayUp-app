import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, LogOut, Settings, Trophy, Users } from "lucide-react";
import { LogoutButton } from "@/components/logout-button";
import { ProfileForm } from "@/components/profile-form";
import { Avatar, Badge, Card, LinkButton, PageShell, SectionHeading } from "@/components/ui";
import { getUserStats, isActivePro, parseJsonList, parseJsonRecord, requireActiveUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export default async function ProfilePage() {
  const user = await requireActiveUser();
  if (!user) redirect("/login?next=/profile");
  if (!user.onboardingCompleted) redirect("/onboarding");

  const [stats, teamCount, friendCount, hostedCompleted] = await Promise.all([
    getUserStats(user.id),
    prisma.teamMember.count({ where: { userId: user.id, status: "ACTIVE" } }),
    prisma.friendship.count({
      where: { status: "ACCEPTED", OR: [{ requesterId: user.id }, { addresseeId: user.id }] },
    }),
    prisma.game.count({ where: { hostId: user.id, status: "COMPLETED" } }),
  ]);
  const favoriteSports = parseJsonList(user.favoriteSports);
  const skillLevels = parseJsonRecord(user.skillLevels);
  const pro = isActivePro(user);

  return (
    <PageShell>
      <SectionHeading
        eyebrow="Profile"
        title="Your player profile"
        description="This is what other players see when they browse games, rosters, and the player directory."
        action={
          <div className="flex flex-wrap gap-2">
            <LinkButton href={`/players/${user.id}`} variant="secondary">View public profile</LinkButton>
            <LinkButton href="/settings"><Settings className="h-4 w-4" /> Settings</LinkButton>
          </div>
        }
      />

      <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
        <div className="space-y-5">
          <Card>
            <div className="flex items-center gap-4">
              <Avatar name={user.name} src={user.avatarUrl} size="lg" />
              <div className="min-w-0">
                <h2 className="truncate text-xl font-bold text-slate-900">{user.name}</h2>
                <p className="text-sm text-slate-500">
                  {user.city && user.state ? `${user.city}, ${user.state}` : "Pensacola area"}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {pro ? <Badge tone="emerald">Pro Host</Badge> : <Badge>Free player</Badge>}
                  {user.role === "ADMIN" ? <Badge tone="blue">Admin</Badge> : null}
                </div>
              </div>
            </div>
            {user.bio ? <p className="mt-4 text-sm leading-6 text-slate-600">{user.bio}</p> : null}
            {!pro ? (
              <Link href="/pro" className="mt-4 inline-flex text-sm font-semibold text-emerald-700 hover:underline">
                Upgrade to Pro Host to host games →
              </Link>
            ) : null}
          </Card>

          <div className="grid grid-cols-2 gap-4">
            {[
              { label: "Games played", value: stats.gamesPlayed, icon: CalendarDays },
              { label: "Games hosted", value: hostedCompleted, icon: Trophy },
              { label: "Friends", value: friendCount, icon: Users },
              { label: "Teams", value: teamCount, icon: Users },
            ].map((item) => (
              <Card key={item.label} className="p-4">
                <item.icon className="h-4 w-4 text-blue-600" />
                <p className="mt-2 text-2xl font-bold text-slate-900">{item.value}</p>
                <p className="text-xs font-medium text-slate-500">{item.label}</p>
              </Card>
            ))}
          </div>

          <Card>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Record</h2>
            <p className="mt-2 text-sm text-slate-700">
              {stats.wins} wins · {stats.losses} losses · {stats.attended} attended
            </p>
            <p className="mt-2 text-xs leading-5 text-slate-500">
              Counted from completed games with published results and confirmed attendance.
            </p>
            <Link href={`/players/${user.id}`} className="mt-3 inline-flex text-sm font-semibold text-blue-600 hover:underline">
              See stats, results, and achievements
            </Link>
          </Card>

          <Card>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Sports & skill</h2>
            {favoriteSports.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {favoriteSports.map((sport) => (
                  <Badge key={sport} tone="blue">{sport} · {skillLevels[sport] ?? "Intermediate"}</Badge>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-500">Add favorite sports in the form.</p>
            )}
            <p className="mt-3 text-xs text-slate-500">
              Profile visibility: {String(user.profileVisibility).toLowerCase()}
            </p>
          </Card>

          <LogoutButton />
        </div>

        <Card>
          <ProfileForm
            mode="profile"
            initial={{
              name: user.name,
              email: user.email,
              bio: user.bio,
              location: user.location,
              avatarUrl: user.avatarUrl,
              city: user.city,
              state: user.state,
              dateOfBirth: user.dateOfBirth?.toISOString() ?? null,
              favoriteSports,
              skillLevels,
              preferredDistanceMiles: user.preferredDistanceMiles,
              notifyEmail: user.notifyEmail,
              notifyPush: user.notifyPush,
              notifyInApp: user.notifyInApp,
              profileVisibility: user.profileVisibility,
            }}
          />
        </Card>
      </div>
    </PageShell>
  );
}
