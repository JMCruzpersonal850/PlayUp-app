import { ForgotPasswordForm } from "@/components/password-forms";
import { PageShell, SectionHeading } from "@/components/ui";

export default function ForgotPasswordPage() {
  return (
    <PageShell className="max-w-lg">
      <SectionHeading
        eyebrow="Account recovery"
        title="Forgot your password?"
        description="Enter the email on your account and we'll send you a link to choose a new password."
      />
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <ForgotPasswordForm />
      </div>
    </PageShell>
  );
}
