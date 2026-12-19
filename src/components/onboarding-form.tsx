"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { SKILL_LEVELS, SPORTS } from "@/lib/constants";
import {
  Avatar,
  ErrorMessage,
  FieldLabel,
  PrimaryButton,
  SelectInput,
  TextInput,
} from "@/components/ui";

export type OnboardingInitial = {
  name: string;
  avatarUrl?: string | null;
  dateOfBirth?: string | null;
  city?: string | null;
  state?: string | null;
  favoriteSports?: string[];
  skillLevels?: Record<string, string>;
  preferredDistanceMiles?: number;
  notifyEmail?: boolean;
  notifyPush?: boolean;
  notifyInApp?: boolean;
};

export function OnboardingForm({ initial }: { initial: OnboardingInitial }) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: initial.name ?? "",
    avatarUrl: initial.avatarUrl ?? "",
    dateOfBirth: initial.dateOfBirth ? initial.dateOfBirth.slice(0, 10) : "",
    city: initial.city ?? "Pensacola",
    state: initial.state ?? "FL",
    favoriteSports: initial.favoriteSports ?? [],
    skillLevels: initial.skillLevels ?? ({} as Record<string, string>),
    preferredDistanceMiles: initial.preferredDistanceMiles ?? 25,
    notifyEmail: initial.notifyEmail ?? true,
    notifyPush: initial.notifyPush ?? true,
    notifyInApp: initial.notifyInApp ?? true,
  });

  function toggleSport(sport: string) {
    setForm((current) => {
      const active = current.favoriteSports.includes(sport);
      return {
        ...current,
        favoriteSports: active
          ? current.favoriteSports.filter((item) => item !== sport)
          : [...current.favoriteSports, sport],
        skillLevels: active
          ? current.skillLevels
          : { ...current.skillLevels, [sport]: current.skillLevels[sport] ?? "Intermediate" },
      };
    });
  }

  function next() {
    setError("");
    if (step === 1) {
      if (form.name.trim().length < 2) return setError("Enter your name (at least 2 characters).");
      if (!form.dateOfBirth) return setError("Enter your date of birth.");
    }
    if (step === 2) {
      if (form.city.trim().length < 2 || form.state.trim().length < 2) {
        return setError("Enter your city and state.");
      }
      if (form.favoriteSports.length === 0) return setError("Pick at least one sport.");
    }
    setStep((current) => Math.min(3, current + 1));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < 3) {
      next();
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          preferredDistanceMiles: Number(form.preferredDistanceMiles),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Unable to save your profile");
        return;
      }
      router.push("/home");
      router.refresh();
    } catch {
      setError("Unable to save your profile. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="flex items-center gap-2" aria-label={`Step ${step} of 3`}>
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className={`h-1.5 flex-1 rounded-full ${item <= step ? "bg-blue-600" : "bg-slate-200"}`}
          />
        ))}
      </div>
      <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">Step {step} of 3</p>

      {step === 1 ? (
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <Avatar name={form.name || "Player"} src={form.avatarUrl || null} size="lg" />
            <div className="flex-1">
              <FieldLabel htmlFor="avatarUrl">Profile photo URL (optional)</FieldLabel>
              <TextInput
                id="avatarUrl"
                value={form.avatarUrl}
                onChange={(event) => setForm({ ...form, avatarUrl: event.target.value })}
                placeholder="https://..."
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="ob-name">Display name</FieldLabel>
            <TextInput
              id="ob-name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="ob-dob">Date of birth</FieldLabel>
            <TextInput
              id="ob-dob"
              type="date"
              value={form.dateOfBirth}
              onChange={(event) => setForm({ ...form, dateOfBirth: event.target.value })}
              required
            />
            <p className="mt-1.5 text-xs text-slate-500">
              PlayUp is for adults 18 and older. Your birth date is never shown publicly.
            </p>
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="ob-city">City</FieldLabel>
              <TextInput id="ob-city" value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} required />
            </div>
            <div>
              <FieldLabel htmlFor="ob-state">State</FieldLabel>
              <TextInput id="ob-state" value={form.state} onChange={(event) => setForm({ ...form, state: event.target.value })} required />
            </div>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-700">Favorite sports (pick all you play)</legend>
            <div className="flex flex-wrap gap-2">
              {SPORTS.map((sport) => {
                const active = form.favoriteSports.includes(sport);
                return (
                  <button
                    key={sport}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleSport(sport)}
                    className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                      active
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:border-blue-300"
                    }`}
                  >
                    {sport}
                  </button>
                );
              })}
            </div>
          </fieldset>
          {form.favoriteSports.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {form.favoriteSports.map((sport) => (
                <div key={sport}>
                  <FieldLabel htmlFor={`ob-skill-${sport}`}>{sport} skill level</FieldLabel>
                  <SelectInput
                    id={`ob-skill-${sport}`}
                    value={form.skillLevels[sport] ?? "Intermediate"}
                    onChange={(event) =>
                      setForm({ ...form, skillLevels: { ...form.skillLevels, [sport]: event.target.value } })
                    }
                  >
                    {SKILL_LEVELS.map((level) => (
                      <option key={level}>{level}</option>
                    ))}
                  </SelectInput>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {step === 3 ? (
        <div className="space-y-4">
          <div>
            <FieldLabel htmlFor="ob-distance">Preferred playing distance (miles)</FieldLabel>
            <TextInput
              id="ob-distance"
              type="number"
              min={1}
              max={200}
              value={form.preferredDistanceMiles}
              onChange={(event) => setForm({ ...form, preferredDistanceMiles: Number(event.target.value) })}
              required
            />
          </div>
          <fieldset className="space-y-2 rounded-xl border border-slate-200 p-4">
            <legend className="px-1 text-sm font-semibold text-slate-800">Notifications</legend>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.notifyInApp}
                onChange={(event) => setForm({ ...form, notifyInApp: event.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              In-app notifications
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.notifyEmail}
                onChange={(event) => setForm({ ...form, notifyEmail: event.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              Email notifications
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={form.notifyPush}
                onChange={(event) => setForm({ ...form, notifyPush: event.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              Push notifications (when available on your device)
            </label>
          </fieldset>
        </div>
      ) : null}

      <ErrorMessage message={error} />
      <div className="flex items-center gap-3">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => setStep((current) => current - 1)}
            className="rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700"
          >
            Back
          </button>
        ) : null}
        <PrimaryButton type="submit" disabled={loading} className="flex-1">
          {step < 3 ? "Continue" : loading ? "Saving..." : "Finish setup"}
        </PrimaryButton>
      </div>
    </form>
  );
}
