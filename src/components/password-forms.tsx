"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { ErrorMessage, FieldLabel, PrimaryButton, TextInput } from "@/components/ui";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [resetPath, setResetPath] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");
    setResetPath("");
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        resetPath?: string;
      };
      if (!response.ok) {
        setError(data.error ?? "Unable to process your request");
        return;
      }
      setMessage(data.message ?? "If an account exists, a reset link is on its way.");
      if (data.resetPath) setResetPath(data.resetPath);
    } catch {
      setError("Unable to process your request. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <FieldLabel htmlFor="forgot-email">Email</FieldLabel>
        <TextInput
          id="forgot-email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
        />
      </div>
      <ErrorMessage message={error} />
      {message ? (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800">
          {message}
          {resetPath ? (
            <>
              {" "}
              <Link href={resetPath} className="font-semibold underline">
                Reset your password now
              </Link>
            </>
          ) : null}
        </div>
      ) : null}
      <PrimaryButton type="submit" disabled={loading} className="w-full">
        {loading ? "Sending..." : "Send reset link"}
      </PrimaryButton>
      <p className="text-center text-sm text-slate-600">
        <Link href="/login" className="font-semibold text-blue-600">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Unable to reset password");
        return;
      }
      setDone(true);
    } catch {
      setError("Unable to reset password. Try again.");
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-4 text-sm text-slate-700">
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-800">
          Your password was updated.
        </p>
        <Link href="/login" className="inline-flex rounded-full bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white">
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <FieldLabel htmlFor="reset-password">New password</FieldLabel>
        <TextInput
          id="reset-password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="new-password"
          minLength={6}
          required
        />
      </div>
      <ErrorMessage message={error || (!token ? "This reset link is missing its token." : "")} />
      <PrimaryButton type="submit" disabled={loading || !token} className="w-full">
        {loading ? "Saving..." : "Set new password"}
      </PrimaryButton>
    </form>
  );
}
