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
  TextArea,
  TextInput,
} from "@/components/ui";

export type ProfileFormInitial = {
  name: string;
  email?: string;
  bio?: string | null;
  location?: string | null;
  avatarUrl?: string | null;
  city?: string | null;
  state?: string | null;
  dateOfBirth?: string | null;
  favoriteSports?: string[];
  skillLevels?: Record<string, string>;
  preferredDistanceMiles?: number;
  notifyEmail?: boolean;
  notifyPush?: boolean;
  notifyInApp?: boolean;
  profileVisibility?: string;
};

export function ProfileForm({
  initial,
  mode = "profile",
}: {
  initial: ProfileFormInitial;
  mode?: "profile" | "settings";
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    name: initial.name,
    bio: initial.bio ?? "",
    location: initial.location ?? "",
    avatarUrl: initial.avatarUrl ?? "",
    city: initial.city ?? "",
    state: initial.state ?? "",
    dateOfBirth: initial.dateOfBirth ? initial.dateOfBirth.slice(0, 10) : "",
    favoriteSports: initial.favoriteSports ?? [],
    skillLevels: initial.skillLevels ?? ({} as Record<string, string>),
    preferredDistanceMiles: initial.preferredDistanceMiles ?? 25,
    notifyEmail: initial.notifyEmail ?? true,
    notifyPush: initial.notifyPush ?? true,
    notifyInApp: initial.notifyInApp ?? true,
    profileVisibility: initial.profileVisibility ?? "PUBLIC",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  function toggleSport(sport: string) {
    setForm((current) => ({
      ...current,
      favoriteSports: current.favoriteSports.includes(sport)
        ? current.favoriteSports.filter((item) => item !== sport)
        : [...current.favoriteSports, sport],
      skillLevels: {
        ...current.skillLevels,
        ...(current.favoriteSports.includes(sport) ? {} : { [sport]: current.skillLevels[sport] ?? "Intermediate" }),
      },
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");
    try {
      const payload: Record<string, unknown> = {
        name: form.name,
        bio: form.bio,
        location: form.location,
        avatarUrl: form.avatarUrl,
        city: form.city,
        state: form.state,
        preferredDistanceMiles: Number(form.preferredDistanceMiles),
        notifyEmail: form.notifyEmail,
        notifyPush: form.notifyPush,
        notifyInApp: form.notifyInApp,
        profileVisibility: form.profileVisibility,
      };
      if (mode === "profile") {
        payload.favoriteSports = form.favoriteSports;
        payload.skillLevels = Object.fromEntries(
          Object.entries(form.skillLevels).filter(([sport]) => form.favoriteSports.includes(sport)),
        );
      }
      if (form.dateOfBirth) payload.dateOfBirth = form.dateOfBirth;

      const response = await fetch("/api/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Unable to update profile");
        return;
      }
      setSuccess("Saved.");
      router.refresh();
    } catch {
      setError("Unable to update profile. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex items-center gap-4">
        <Avatar name={form.name || "Player"} src={form.avatarUrl || null} size="lg" />
        <div className="flex-1">
          <FieldLabel htmlFor="avatarUrl">Profile photo URL</FieldLabel>
          <TextInput
            id="avatarUrl"
            value={form.avatarUrl}
            onChange={(event) => setForm({ ...form, avatarUrl: event.target.value })}
            placeholder="https://..."
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="name">Display name</FieldLabel>
          <TextInput id="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
        </div>
        <div>
          <FieldLabel htmlFor="dob">Date of birth (18+)</FieldLabel>
          <TextInput
            id="dob"
            type="date"
            value={form.dateOfBirth}
            onChange={(event) => setForm({ ...form, dateOfBirth: event.target.value })}
          />
        </div>
        <div>
          <FieldLabel htmlFor="city">City</FieldLabel>
          <TextInput id="city" value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} placeholder="Pensacola" />
        </div>
        <div>
          <FieldLabel htmlFor="state">State</FieldLabel>
          <TextInput id="state" value={form.state} onChange={(event) => setForm({ ...form, state: event.target.value })} placeholder="FL" />
        </div>
        <div className="sm:col-span-2">
          <FieldLabel htmlFor="location">Home area shown on profile</FieldLabel>
          <TextInput id="location" value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="Pensacola, FL" />
        </div>
        <div className="sm:col-span-2">
          <FieldLabel htmlFor="bio">Bio</FieldLabel>
          <TextArea id="bio" value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} placeholder="Weekend hoop runner, always looking for a 5v5." />
        </div>
      </div>

      {mode === "profile" ? (
        <>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold text-slate-800">Favorite sports</legend>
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
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-slate-800">Skill level by sport</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {form.favoriteSports.map((sport) => (
                  <div key={sport} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <FieldLabel htmlFor={`skill-${sport}`}>{sport}</FieldLabel>
                    <SelectInput
                      id={`skill-${sport}`}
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
            </fieldset>
          ) : null}
        </>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="distance">Preferred playing distance (miles)</FieldLabel>
          <TextInput
            id="distance"
            type="number"
            min={1}
            max={200}
            value={form.preferredDistanceMiles}
            onChange={(event) => setForm({ ...form, preferredDistanceMiles: Number(event.target.value) })}
          />
        </div>
        <div>
          <FieldLabel htmlFor="visibility">Profile visibility</FieldLabel>
          <SelectInput
            id="visibility"
            value={form.profileVisibility}
            onChange={(event) => setForm({ ...form, profileVisibility: event.target.value })}
          >
            <option value="PUBLIC">Public — any PlayUp player</option>
            <option value="FRIENDS">Friends only</option>
            <option value="PRIVATE">Only me</option>
          </SelectInput>
        </div>
      </div>

      <fieldset className="rounded-xl border border-slate-200 p-4">
        <legend className="px-1 text-sm font-semibold text-slate-800">Notifications</legend>
        <div className="space-y-2 text-sm text-slate-700">
          {(
            [
              ["notifyInApp", "In-app notifications"],
              ["notifyEmail", "Email notifications (when email delivery is configured)"],
              ["notifyPush", "Push notifications (saved preference; web push needs VAPID keys)"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form[key]}
                onChange={(event) => setForm({ ...form, [key]: event.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <ErrorMessage message={error} />
      {success ? <p className="text-sm font-medium text-emerald-700">{success}</p> : null}
      <PrimaryButton type="submit" disabled={loading}>
        {loading ? "Saving..." : "Save profile"}
      </PrimaryButton>
    </form>
  );
}
