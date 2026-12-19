"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { ParkPicker, type SelectedPark } from "@/components/park-picker";
import { SKILL_LEVELS, SPORTS, type SkillLevel, type Sport } from "@/lib/constants";
import { getSportConfig, getSportFormats } from "@/lib/sports";
import { defaultPensacolaDateTime, PENSACOLA_TIME_ZONE } from "@/lib/time";
import type { PensacolaPark } from "@/lib/parks";
import {
  ErrorMessage,
  FieldLabel,
  PrimaryButton,
  SelectInput,
  TextArea,
  TextInput,
} from "@/components/ui";

export type GameWizardInitial = {
  id: string;
  title: string;
  description: string | null;
  sport: string;
  parkId: string | null;
  parkName: string | null;
  address: string | null;
  location: string;
  latitude: number | null;
  longitude: number | null;
  dateTime: string;
  durationMinutes: number;
  maxPlayers: number;
  minPlayers: number;
  skillLevel: string;
  format: string;
  ageMin: number;
  ageMax: number;
  isPrivate: boolean;
  recurringRule: string;
  recurringUntil: string | null;
  equipment: string | null;
  rules: string | null;
  parkingInfo: string | null;
  meetingPoint: string | null;
};

function centralInput(iso: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PENSACOLA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}

const STEPS = ["Sport", "Where", "When", "Settings", "Review"];

export function CreateGameForm({
  parks,
  initial,
  preselectedParkId,
}: {
  parks: PensacolaPark[];
  initial?: GameWizardInitial;
  preselectedParkId?: string;
}) {
  const router = useRouter();
  const editing = Boolean(initial);
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const preferredPark = preselectedParkId
    ? parks.find((park) => park.id === preselectedParkId) ?? null
    : null;
  const [selectedPark, setSelectedPark] = useState<SelectedPark | null>(
    initial?.parkId
      ? {
          parkId: initial.parkId,
          parkName: initial.parkName ?? "",
          location: initial.location,
          address: initial.address ?? "",
          latitude: initial.latitude ?? 0,
          longitude: initial.longitude ?? 0,
        }
      : preferredPark
        ? {
            parkId: preferredPark.id,
            parkName: preferredPark.name,
            location: `${preferredPark.city}, ${preferredPark.state}`,
            address: `${preferredPark.name}, ${preferredPark.city}, ${preferredPark.state}`,
            latitude: preferredPark.latitude,
            longitude: preferredPark.longitude,
          }
        : null,
  );

  const initialSport = (SPORTS as readonly string[]).includes(initial?.sport ?? "")
    ? (initial!.sport as Sport)
    : SPORTS[0];

  const [form, setForm] = useState({
    title: initial?.title ?? "",
    description: initial?.description ?? "",
    sport: initialSport,
    dateTime: initial ? centralInput(initial.dateTime) : defaultPensacolaDateTime(),
    durationMinutes: initial?.durationMinutes ?? 90,
    maxPlayers: initial?.maxPlayers ?? getSportConfig(initialSport).defaultMaxPlayers,
    minPlayers: initial?.minPlayers ?? getSportConfig(initialSport).defaultMinPlayers,
    skillLevel: (initial?.skillLevel && (SKILL_LEVELS as readonly string[]).includes(initial.skillLevel)
      ? initial.skillLevel
      : "All levels") as SkillLevel,
    format: initial?.format ?? getSportFormats(initialSport)[0],
    ageMin: initial?.ageMin ?? 18,
    ageMax: initial?.ageMax ?? 99,
    isPrivate: initial?.isPrivate ?? false,
    recurringRule: editing ? "NONE" : initial?.recurringRule ?? "NONE",
    recurringUntil: initial?.recurringUntil ? initial.recurringUntil.slice(0, 10) : "",
    equipment: initial?.equipment ?? "",
    rules: initial?.rules ?? "",
    parkingInfo: initial?.parkingInfo ?? "",
    meetingPoint: initial?.meetingPoint ?? "",
  });

  const formats = getSportFormats(form.sport);
  const config = getSportConfig(form.sport);

  function next() {
    setError("");
    if (step === 1 && form.title.trim().length < 3) {
      return setError("Give your game a title (at least 3 characters).");
    }
    if (step === 2 && !selectedPark) return setError("Pick a park from the map or list.");
    if (step === 3) {
      if (!form.dateTime) return setError("Choose a date and time.");
      if (form.recurringRule !== "NONE" && !form.recurringUntil) {
        return setError("Choose when the recurring series ends.");
      }
    }
    if (step === 4) {
      if (form.minPlayers > form.maxPlayers) return setError("Minimum players cannot exceed maximum players.");
      if (form.ageMin > form.ageMax) return setError("Maximum age must be at least the minimum age.");
    }
    setStep((current) => Math.min(STEPS.length, current + 1));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < STEPS.length) {
      next();
      return;
    }
    if (!selectedPark) {
      setStep(2);
      setError("Pick a park from the map or list.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const payload = {
        ...form,
        parkId: selectedPark.parkId,
        address: selectedPark.address,
        location: selectedPark.location,
        format: formats.includes(form.format) ? form.format : formats[0],
        recurringUntil: form.recurringRule === "NONE" ? null : form.recurringUntil || null,
      };
      const response = await fetch(editing ? `/api/games/${initial!.id}` : "/api/games", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        game?: { id: string };
      };
      if (!response.ok || !data.game) {
        setError(data.error ?? "Unable to save game");
        return;
      }
      router.push(`/games/${data.game.id}`);
      router.refresh();
    } catch {
      setError("Unable to save game. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {STEPS.map((label, index) => {
          const number = index + 1;
          const reachable = number <= step;
          return (
            <button
              key={label}
              type="button"
              onClick={() => number < step && setStep(number)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                number === step
                  ? "bg-blue-600 text-white"
                  : reachable
                    ? "bg-blue-50 text-blue-700"
                    : "bg-slate-100 text-slate-500"
              }`}
            >
              {number}. {label}
            </button>
          );
        })}
      </div>

      {step === 1 ? (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">What are you hosting?</h2>
          <div>
            <FieldLabel htmlFor="title">Game title</FieldLabel>
            <TextInput
              id="title"
              value={form.title}
              onChange={(event) => setForm({ ...form, title: event.target.value })}
              placeholder="Sunday evening 5v5 run"
              required
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="sport">Sport</FieldLabel>
              <SelectInput
                id="sport"
                value={form.sport}
                onChange={(event) => {
                  const sport = event.target.value as Sport;
                  const nextConfig = getSportConfig(sport);
                  setForm({
                    ...form,
                    sport,
                    format: nextConfig.formats[0],
                    maxPlayers: nextConfig.defaultMaxPlayers,
                    minPlayers: nextConfig.defaultMinPlayers,
                  });
                }}
              >
                {SPORTS.map((sport) => (
                  <option key={sport} value={sport}>
                    {sport}
                  </option>
                ))}
              </SelectInput>
            </div>
            <div>
              <FieldLabel htmlFor="format">Format</FieldLabel>
              <SelectInput
                id="format"
                value={form.format}
                onChange={(event) => setForm({ ...form, format: event.target.value })}
              >
                {formats.map((format) => (
                  <option key={format}>{format}</option>
                ))}
              </SelectInput>
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="description">Description</FieldLabel>
            <TextArea
              id="description"
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              placeholder="Bring a light and dark shirt. Teams picked before tip-off."
            />
          </div>
        </section>
      ) : null}

      {step === 2 ? (
        <section className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Where are you playing?</h2>
            <p className="mt-1 text-sm text-slate-600">
              Search or tap a pin. {config.name} games are usually played at parks with the right courts and fields.
            </p>
          </div>
          <ParkPicker parks={parks} value={selectedPark} onChange={setSelectedPark} />
          {selectedPark ? (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              Venue: <strong>{selectedPark.parkName}</strong> · {selectedPark.address}
            </p>
          ) : null}
        </section>
      ) : null}

      {step === 3 ? (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">When should everyone show up?</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="dateTime">Date and time (Central Time)</FieldLabel>
              <TextInput
                id="dateTime"
                type="datetime-local"
                value={form.dateTime}
                onChange={(event) => setForm({ ...form, dateTime: event.target.value })}
                required
              />
            </div>
            <div>
              <FieldLabel htmlFor="durationMinutes">Duration (minutes)</FieldLabel>
              <TextInput
                id="durationMinutes"
                type="number"
                min={15}
                max={600}
                value={form.durationMinutes}
                onChange={(event) => setForm({ ...form, durationMinutes: Number(event.target.value) })}
              />
            </div>
            {!editing ? (
              <>
                <div>
                  <FieldLabel htmlFor="recurringRule">Repeat this game</FieldLabel>
                  <SelectInput
                    id="recurringRule"
                    value={form.recurringRule}
                    onChange={(event) => setForm({ ...form, recurringRule: event.target.value })}
                  >
                    <option value="NONE">Does not repeat</option>
                    <option value="WEEKLY">Weekly</option>
                    <option value="BIWEEKLY">Every 2 weeks</option>
                  </SelectInput>
                </div>
                {form.recurringRule !== "NONE" ? (
                  <div>
                    <FieldLabel htmlFor="recurringUntil">Repeat until</FieldLabel>
                    <TextInput
                      id="recurringUntil"
                      type="date"
                      value={form.recurringUntil}
                      onChange={(event) => setForm({ ...form, recurringUntil: event.target.value })}
                    />
                    <p className="mt-1 text-xs text-slate-500">Up to 12 sessions are scheduled.</p>
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        </section>
      ) : null}

      {step === 4 ? (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">Roster and game details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel htmlFor="maxPlayers">Max players</FieldLabel>
              <TextInput
                id="maxPlayers"
                type="number"
                min={2}
                max={100}
                value={form.maxPlayers}
                onChange={(event) => setForm({ ...form, maxPlayers: Number(event.target.value) })}
                required
              />
            </div>
            <div>
              <FieldLabel htmlFor="minPlayers">Min players to run</FieldLabel>
              <TextInput
                id="minPlayers"
                type="number"
                min={2}
                max={100}
                value={form.minPlayers}
                onChange={(event) => setForm({ ...form, minPlayers: Number(event.target.value) })}
              />
            </div>
            <div>
              <FieldLabel htmlFor="skillLevel">Skill level</FieldLabel>
              <SelectInput
                id="skillLevel"
                value={form.skillLevel}
                onChange={(event) => setForm({ ...form, skillLevel: event.target.value as SkillLevel })}
              >
                {SKILL_LEVELS.map((level) => (
                  <option key={level}>{level}</option>
                ))}
              </SelectInput>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel htmlFor="ageMin">Age min</FieldLabel>
                <TextInput
                  id="ageMin"
                  type="number"
                  min={18}
                  max={99}
                  value={form.ageMin}
                  onChange={(event) => setForm({ ...form, ageMin: Number(event.target.value) })}
                />
              </div>
              <div>
                <FieldLabel htmlFor="ageMax">Age max</FieldLabel>
                <TextInput
                  id="ageMax"
                  type="number"
                  min={18}
                  max={99}
                  value={form.ageMax}
                  onChange={(event) => setForm({ ...form, ageMax: Number(event.target.value) })}
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.isPrivate}
                  onChange={(event) => setForm({ ...form, isPrivate: event.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                Private game — hidden from discovery, invite-only
              </label>
            </div>
            <div>
              <FieldLabel htmlFor="equipment">Equipment</FieldLabel>
              <TextInput
                id="equipment"
                value={form.equipment}
                onChange={(event) => setForm({ ...form, equipment: event.target.value })}
                placeholder="Bring a basketball, water"
              />
            </div>
            <div>
              <FieldLabel htmlFor="meetingPoint">Meeting point</FieldLabel>
              <TextInput
                id="meetingPoint"
                value={form.meetingPoint}
                onChange={(event) => setForm({ ...form, meetingPoint: event.target.value })}
                placeholder="North court by the pavilion"
              />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel htmlFor="parkingInfo">Parking info</FieldLabel>
              <TextInput
                id="parkingInfo"
                value={form.parkingInfo}
                onChange={(event) => setForm({ ...form, parkingInfo: event.target.value })}
                placeholder="Free lot off Main St"
              />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel htmlFor="rules">House rules</FieldLabel>
              <TextArea
                id="rules"
                value={form.rules}
                onChange={(event) => setForm({ ...form, rules: event.target.value })}
                placeholder="Call your own fouls, no dunking on the rims..."
              />
            </div>
          </div>
        </section>
      ) : null}

      {step === 5 ? (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-900">Review and publish</h2>
          <dl className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2">
            {[
              ["Title", form.title],
              ["Sport", `${form.sport} · ${form.format}`],
              ["Venue", selectedPark?.parkName ?? "No park selected"],
              ["Address", selectedPark?.address ?? ""],
              ["When", `${form.dateTime.replace("T", " ")} Central`],
              ["Duration", `${form.durationMinutes} minutes`],
              ["Roster", `${form.minPlayers}-${form.maxPlayers} players`],
              ["Skill", form.skillLevel],
              ["Ages", `${form.ageMin}-${form.ageMax}`],
              ["Visibility", form.isPrivate ? "Private (invite-only)" : "Public"],
              ["Recurring", form.recurringRule === "NONE" ? "One session" : `${form.recurringRule.toLowerCase()} until ${form.recurringUntil}`],
              ["Equipment", form.equipment || "Not specified"],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
                <dd className="mt-0.5 text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-slate-500">
            {editing
              ? "Saving notifies everyone on the roster about the changes."
              : "Publishing opens registration immediately. Players in your area who follow this sport get a notification."}
          </p>
        </section>
      ) : null}

      <ErrorMessage message={error} />
      <div className="flex flex-wrap items-center gap-3">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => {
              setError("");
              setStep((current) => current - 1);
            }}
            className="rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700"
          >
            Back
          </button>
        ) : null}
        <PrimaryButton type="submit" disabled={loading} className="flex-1 sm:flex-none sm:px-8">
          {step < STEPS.length
            ? "Continue"
            : loading
              ? "Saving..."
              : editing
                ? "Save changes"
                : "Publish game"}
        </PrimaryButton>
      </div>
    </form>
  );
}
