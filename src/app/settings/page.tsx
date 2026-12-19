import Link from "next/link";
import { redirect } from "next/navigation";
import { BellRing, CreditCard, Lock, ShieldCheck, UserCog } from "lucide-react";
import { LogoutButton } from "@/components/logout-button";
import { ProfileForm } from "@/components/profile-form";
import { Badge, Card, LinkButton, PageShell, SectionHeading } from "@/components/ui";
import { isActivePro, parseJsonList, parseJsonRecord, requireActiveUser } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export default async function SettingsPage() {
  const user = await requireActiveUser();
  if (!user) redirect("/login?next=/settings");
  if (!user.onboardingCompleted) redirect("/onboarding");

  const subscription = await prisma.subscription.findUnique({ where: { userId: user.id } });
  const pro = isActivePro(user);

  return (
    <PageShell className="max-w-3xl">
      <SectionHeading
        eyebrow="Account"
        title="Settings"
        description="Manage your profile details, notification preferences, privacy, and membership."
      />

      <div className="space-y-6">
        <section className="grid gap-4 sm:grid-cols-3">
          <Link href="/pro" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-300 hover:shadow-md">
            <CreditCard className="h-5 w-5 text-emerald-600" />
            <p className="mt-3 flex items-center gap-2 font-semibold text-slate-900">Membership</p>
            <p className="mt-1 text-sm text-slate-600">
              {pro ? `Pro Host · ${subscription?.interval === "ANNUAL" ? "Annual" : "Monthly"}` : "Free player"}
            </p>
          </Link>
          <Link href="/notifications" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md">
            <BellRing className="h-5 w-5 text-blue-600" />
            <p className="mt-3 font-semibold text-slate-900">Notifications</p>
            <p className="mt-1 text-sm text-slate-600">View reminders, invites, and updates</p>
          </Link>
          <Link href="/friends" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md">
            <ShieldCheck className="h-5 w-5 text-blue-600" />
            <p className="mt-3 font-semibold text-slate-900">Blocked players</p>
            <p className="mt-1 text-sm text-slate-600">Manage blocks, friends, and requests</p>
          </Link>
        </section>

        <Card>
          <div className="mb-5 flex items-center gap-2">
            <UserCog className="h-5 w-5 text-blue-600" />
            <h2 className="text-lg font-semibold text-slate-900">Profile, privacy & notifications</h2>
          </div>
          <ProfileForm
            mode="settings"
            initial={{
              name: user.name,
              email: user.email,
              bio: user.bio,
              location: user.location,
              avatarUrl: user.avatarUrl,
              city: user.city,
              state: user.state,
              dateOfBirth: user.dateOfBirth?.toISOString() ?? null,
              favoriteSports: parseJsonList(user.favoriteSports),
              skillLevels: parseJsonRecord(user.skillLevels),
              preferredDistanceMiles: user.preferredDistanceMiles,
              notifyEmail: user.notifyEmail,
              notifyPush: user.notifyPush,
              notifyInApp: user.notifyInApp,
              profileVisibility: user.profileVisibility,
            }}
          />
        </Card>

        <Card>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <Lock className="h-5 w-5 text-blue-600" /> Security & account
          </h2>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <Badge>{user.email}</Badge>
            <Badge tone={pro ? "emerald" : "slate"}>{pro ? "Pro Host" : "Free player"}</Badge>
            {user.role === "ADMIN" ? <Badge tone="blue">Admin</Badge> : null}
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <LinkButton href="/forgot-password" variant="secondary">Change password</LinkButton>
            <LinkButton href="/privacy" variant="secondary">Privacy policy</LinkButton>
            <LinkButton href="/safety" variant="secondary">Safety center</LinkButton>
            <LogoutButton />
          </div>
        </Card>
      </div>
    </PageShell>
  );
}
