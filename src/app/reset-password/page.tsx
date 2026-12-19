import { ResetPasswordForm } from "@/components/password-forms";
import { PageShell, SectionHeading } from "@/components/ui";

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;

  return (
    <PageShell className="max-w-lg">
      <SectionHeading
        eyebrow="Account recovery"
        title="Choose a new password"
        description="Your reset link expires after one hour and can only be used once."
      />
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <ResetPasswordForm token={params.token ?? ""} />
      </div>
    </PageShell>
  );
}
