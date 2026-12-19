import { redirect } from "next/navigation";
import Link from "next/link";
import { LoginForm } from "@/components/login-form";
import { PageShell, SectionHeading } from "@/components/ui";
import { requireActiveUser } from "@/lib/api";
import { safeNextPath } from "@/lib/utils";

type LoginPageProps = {
  searchParams: Promise<{ next?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const next = safeNextPath(params.next, "/home");
  if (await requireActiveUser()) redirect("/home");

  return (
    <PageShell className="max-w-lg">
      <SectionHeading
        eyebrow="Account"
        title="Welcome back"
        description="Sign in to join games, manage your roster, and host new sessions."
      />
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <LoginForm next={next} />
        <p className="mt-5 text-center text-sm text-slate-600">
          <Link href="/forgot-password" className="font-medium text-blue-600 hover:text-blue-700">
            Forgot your password?
          </Link>
        </p>
      </div>
    </PageShell>
  );
}
