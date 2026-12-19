import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/register-form";
import { PageShell, SectionHeading } from "@/components/ui";
import { requireActiveUser } from "@/lib/api";
import { safeNextPath } from "@/lib/utils";

type RegisterPageProps = {
  searchParams: Promise<{ next?: string }>;
};

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const params = await searchParams;
  const next = safeNextPath(params.next, "/onboarding");
  if (await requireActiveUser()) redirect("/home");

  return (
    <PageShell className="max-w-lg">
      <SectionHeading
        eyebrow="Join PlayUp"
        title="Create your account"
        description="Free for players. Set up your profile in under a minute, then find a game near you."
      />
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <RegisterForm next={next} />
        <p className="mt-5 text-center text-xs text-slate-500">
          By creating an account you agree to our{" "}
          <a href="/terms" className="underline">Terms</a> and{" "}
          <a href="/privacy" className="underline">Privacy Policy</a>. You must be 18 or older.
        </p>
      </div>
    </PageShell>
  );
}
