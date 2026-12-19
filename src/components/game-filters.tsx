"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { SKILL_LEVELS, SPORTS } from "@/lib/constants";
import { FieldLabel, PrimaryButton, SelectInput, TextInput } from "@/components/ui";

type ParkOption = { id: string; name: string };
type FormatOption = { name: string; formats: string[] };

export function GameFilters({
  parks = [],
  formats = [],
}: {
  parks?: ParkOption[];
  formats?: FormatOption[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [values, setValues] = useState({
    q: searchParams.get("q") ?? "",
    sport: searchParams.get("sport") ?? "",
    location: searchParams.get("location") ?? "",
    parkId: searchParams.get("parkId") ?? "",
    skillLevel: searchParams.get("skillLevel") ?? "",
    format: searchParams.get("format") ?? "",
    date: searchParams.get("date") ?? "",
    timeOfDay: searchParams.get("timeOfDay") ?? "",
    available: searchParams.get("available") ?? "",
    age: searchParams.get("age") ?? "",
    maxDistance: searchParams.get("maxDistance") ?? "",
  });

  const selectedSportFormats = formats.find((item) => item.name === values.sport)?.formats ?? [];

  function update(key: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(values)) {
      if (value) params.set(key, value);
    }
    router.push(`/games?${params.toString()}`);
  }

  function reset() {
    setValues({
      q: "",
      sport: "",
      location: "",
      parkId: "",
      skillLevel: "",
      format: "",
      date: "",
      timeOfDay: "",
      available: "",
      age: "",
      maxDistance: "",
    });
    router.push("/games");
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4"
    >
      <div className="sm:col-span-2">
        <FieldLabel htmlFor="filter-q">Search</FieldLabel>
        <TextInput
          id="filter-q"
          value={values.q}
          onChange={(event) => update("q", event.target.value)}
          placeholder="Park run, 5v5, Sunday soccer..."
        />
      </div>
      <div>
        <FieldLabel htmlFor="filter-sport">Sport</FieldLabel>
        <SelectInput id="filter-sport" value={values.sport} onChange={(event) => update("sport", event.target.value)}>
          <option value="">All sports</option>
          {SPORTS.map((sport) => (
            <option key={sport}>{sport}</option>
          ))}
        </SelectInput>
      </div>
      <div>
        <FieldLabel htmlFor="filter-date">Date</FieldLabel>
        <TextInput id="filter-date" type="date" value={values.date} onChange={(event) => update("date", event.target.value)} />
      </div>
      <div>
        <FieldLabel htmlFor="filter-park">Park</FieldLabel>
        <SelectInput id="filter-park" value={values.parkId} onChange={(event) => update("parkId", event.target.value)}>
          <option value="">Any park</option>
          {parks.map((park) => (
            <option key={park.id} value={park.id}>
              {park.name}
            </option>
          ))}
        </SelectInput>
      </div>
      <div>
        <FieldLabel htmlFor="filter-skill">Skill level</FieldLabel>
        <SelectInput id="filter-skill" value={values.skillLevel} onChange={(event) => update("skillLevel", event.target.value)}>
          <option value="">Any level</option>
          {SKILL_LEVELS.map((level) => (
            <option key={level}>{level}</option>
          ))}
        </SelectInput>
      </div>
      <div>
        <FieldLabel htmlFor="filter-format">Format</FieldLabel>
        <SelectInput
          id="filter-format"
          value={values.format}
          onChange={(event) => update("format", event.target.value)}
          disabled={selectedSportFormats.length === 0}
        >
          <option value="">Any format</option>
          {selectedSportFormats.map((format) => (
            <option key={format}>{format}</option>
          ))}
        </SelectInput>
      </div>
      <div>
        <FieldLabel htmlFor="filter-time">Time of day (Central)</FieldLabel>
        <SelectInput id="filter-time" value={values.timeOfDay} onChange={(event) => update("timeOfDay", event.target.value)}>
          <option value="">Any time</option>
          <option value="morning">Morning</option>
          <option value="afternoon">Afternoon</option>
          <option value="evening">Evening</option>
        </SelectInput>
      </div>
      <div>
        <FieldLabel htmlFor="filter-age">My age</FieldLabel>
        <TextInput
          id="filter-age"
          type="number"
          min={18}
          max={99}
          value={values.age}
          onChange={(event) => update("age", event.target.value)}
          placeholder="Any"
        />
      </div>
      <div>
        <FieldLabel htmlFor="filter-location">Location text</FieldLabel>
        <TextInput
          id="filter-location"
          value={values.location}
          onChange={(event) => update("location", event.target.value)}
          placeholder="Pensacola"
        />
      </div>
      <label className="flex items-center gap-2 self-end pb-2.5 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={values.available === "true"}
          onChange={(event) => update("available", event.target.checked ? "true" : "")}
          className="h-4 w-4 rounded border-slate-300 text-blue-600"
        />
        Only games with open spots
      </label>
      <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
        <PrimaryButton type="submit">Apply filters</PrimaryButton>
        <button type="button" onClick={reset} className="px-3 py-2 text-sm font-medium text-slate-500 hover:text-slate-800">
          Reset
        </button>
      </div>
    </form>
  );
}
