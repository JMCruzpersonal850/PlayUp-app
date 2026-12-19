"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { SPORTS } from "@/lib/constants";
import { ErrorMessage, FieldLabel, PrimaryButton, SelectInput, TextArea, TextInput } from "@/components/ui";

export function CreateTeamForm() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", sport: SPORTS[0] as string, description: "", logoUrl: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string; team?: { id: string } };
      if (!response.ok || !data.team) {
        setError(data.error ?? "Unable to create team");
        return;
      }
      router.push(`/teams/${data.team.id}`);
      router.refresh();
    } catch {
      setError("Unable to create team. Check your connection.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="team-name">Team name</FieldLabel>
          <TextInput id="team-name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Pensacola Hoops Club" required />
        </div>
        <div>
          <FieldLabel htmlFor="team-sport">Sport</FieldLabel>
          <SelectInput id="team-sport" value={form.sport} onChange={(event) => setForm({ ...form, sport: event.target.value })}>
            {SPORTS.map((sport) => <option key={sport}>{sport}</option>)}
          </SelectInput>
        </div>
        <div className="sm:col-span-2">
          <FieldLabel htmlFor="team-description">Description (optional)</FieldLabel>
          <TextArea id="team-description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Competitive rec team playing Tuesday nights and weekend tournaments." />
        </div>
        <div className="sm:col-span-2">
          <FieldLabel htmlFor="team-logo">Logo URL (optional)</FieldLabel>
          <TextInput id="team-logo" value={form.logoUrl} onChange={(event) => setForm({ ...form, logoUrl: event.target.value })} placeholder="https://..." />
        </div>
      </div>
      <ErrorMessage message={error} />
      <PrimaryButton type="submit" disabled={loading}>{loading ? "Creating..." : "Create team"}</PrimaryButton>
    </form>
  );
}

export function JoinTeamButton({
  teamId,
  joined,
  invited,
  variant = "primary",
}: {
  teamId: string;
  joined?: boolean;
  invited?: boolean;
  variant?: "primary" | "secondary";
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function join() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/teams/${teamId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ self: true }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Unable to join team");
        return;
      }
      router.refresh();
    } catch {
      setError("Unable to join team. Try again.");
    } finally {
      setLoading(false);
    }
  }

  if (joined) return <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">Member</span>;
  if (invited) {
    return (
      <a href={`/teams/${teamId}`} className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100">
        Review invite
      </a>
    );
  }
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={join}
        disabled={loading}
        className={`rounded-full px-4 py-2 text-xs font-semibold transition disabled:opacity-60 ${
          variant === "primary" ? "bg-blue-600 text-white hover:bg-blue-700" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
        }`}
      >
        {loading ? "Joining..." : "Join team"}
      </button>
      {error ? <span className="max-w-40 text-right text-[10px] text-rose-600">{error}</span> : null}
    </div>
  );
}
