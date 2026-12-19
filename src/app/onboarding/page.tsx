import { redirect } from "next/navigation";
import { OnboardingForm } from "@/components/onboarding-form";
import { PageShell, SectionHeading } from "@/components/ui";
import { parseJsonList, parseJsonRecord } from "@/lib/api";
import { requireActiveUser } from "@/lib/api";

export default async function OnboardingPage() {
  const user = await requireActiveUser();
  if (!user) redirect("/login?next=/onboarding");

  return (
    <PageShell className="max-w-2xl">
      <SectionHeading
        eyebrow="Welcome to PlayUp"
        title="Set up your player profile"
        description="This helps us show games you'll actually want to play. It only takes a minute."
      />
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <OnboardingForm
          initial={{
            name: user.name,
            avatarUrl: user.avatarUrl,
            dateOfBirth: user.dateOfBirth?.toISOString() ?? null,
            city: user.city,
            state: user.state,
            favoriteSports: parseJsonList(user.favoriteSports),
            skillLevels: parseJsonRecord(user.skillLevels),
            preferredDistanceMiles: user.preferredDistanceMiles,
            notifyEmail: user.notifyEmail,
            notifyPush: user.notifyPush,
            notifyInApp: user.notifyInApp,
          }}
        />
      </div>
    </PageShell>
  );
}
