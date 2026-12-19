"use client";

import { useState } from "react";
import type { PensacolaPark } from "@/lib/parks";
import { ParkBusinessPanel } from "@/components/park-business-panel";
import { PensacolaParksMap, type ParkListing } from "@/components/pensacola-parks-map";

export type SelectedPark = {
  parkId: string;
  parkName: string;
  location: string;
  address: string;
  placeId?: string;
  latitude: number;
  longitude: number;
};

type ParkPickerProps = {
  parks: PensacolaPark[];
  value?: SelectedPark | null;
  onChange: (park: SelectedPark | null) => void;
};

export function ParkPicker({ parks, value, onChange }: ParkPickerProps) {
  const [activeParkId, setActiveParkId] = useState<string | null>(value?.parkId ?? null);
  const [listing, setListing] = useState<ParkListing | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasGoogleApiKey, setHasGoogleApiKey] = useState(false);

  const activePark = parks.find((park) => park.id === activeParkId) ?? null;

  async function loadListing(park: PensacolaPark) {
    setActiveParkId(park.id);
    setLoading(true);
    setError("");
    setListing(null);
    try {
      const response = await fetch(`/api/parks/${park.id}/listing`);
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        listing?: ParkListing;
        hasGoogleApiKey?: boolean;
      };
      if (!response.ok) throw new Error(data.error ?? "Unable to load park details");
      setListing(data.listing ?? null);
      setHasGoogleApiKey(Boolean(data.hasGoogleApiKey));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load park details");
    } finally {
      setLoading(false);
    }
  }

  function handleSelectPark() {
    if (!activePark) return;
    onChange({
      parkId: activePark.id,
      parkName: activePark.name,
      location: `${activePark.city ?? "Pensacola"}, ${activePark.state ?? "FL"}`,
      address: listing?.formattedAddress ?? `${activePark.name}, ${activePark.city ?? "Pensacola"}, ${activePark.state ?? "FL"}`,
      placeId: listing?.placeId,
      latitude: activePark.latitude,
      longitude: activePark.longitude,
    });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
      <PensacolaParksMap
        parks={parks}
        selectedParkId={value?.parkId}
        activeParkId={activePark?.id}
        onParkSelect={loadListing}
        compact
      />
      {activePark ? (
        <ParkBusinessPanel
          park={activePark}
          listing={listing}
          loading={loading}
          error={error}
          selected={value?.parkId === activePark.id}
          hasGoogleApiKey={hasGoogleApiKey}
          onSelect={handleSelectPark}
        />
      ) : (
        <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 text-center text-sm text-slate-500">
          Pick a park from the map or list to see its details and choose your venue.
        </div>
      )}
    </div>
  );
}
