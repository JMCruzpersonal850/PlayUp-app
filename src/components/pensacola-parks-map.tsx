"use client";

import {
  APIProvider,
  AdvancedMarker,
  Map,
  Pin,
} from "@vis.gl/react-google-maps";
import { MapPin, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { getConfiguredMapId, getGoogleMapsClientKey } from "@/lib/google-config";
import type { PensacolaPark } from "@/lib/parks";
import { PENSACOLA_CENTER } from "@/lib/parks";
import { TextInput } from "@/components/ui";

export type ParkListing = {
  placeId: string;
  name: string;
  formattedAddress: string;
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  websiteUri?: string;
  phoneNumber?: string;
  photoUrl?: string;
  openingHours?: string[];
  businessStatus?: string;
  types?: string[];
};

type ParksMapProps = {
  parks: PensacolaPark[];
  selectedParkId?: string;
  activeParkId?: string;
  onParkSelect: (park: PensacolaPark) => void;
  compact?: boolean;
};

function ParkButtons({
  parks,
  selectedParkId,
  onParkSelect,
}: {
  parks: PensacolaPark[];
  selectedParkId?: string;
  onParkSelect: (park: PensacolaPark) => void;
}) {
  return (
    <div className="grid max-h-[360px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
      {parks.map((park) => {
        const isSelected = park.id === selectedParkId;
        return (
          <button
            key={park.id}
            type="button"
            onClick={() => onParkSelect(park)}
            className={`rounded-xl border px-3.5 py-2.5 text-left transition ${
              isSelected
                ? "border-blue-500 bg-blue-50 ring-1 ring-blue-200"
                : "border-slate-200 bg-white hover:border-blue-300 hover:bg-blue-50/40"
            }`}
          >
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <MapPin className="h-4 w-4 text-blue-600" />
              {park.name}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              {park.city}, {park.state}
            </p>
          </button>
        );
      })}
      {parks.length === 0 ? (
        <p className="col-span-full py-6 text-center text-sm text-slate-500">No parks match your search.</p>
      ) : null}
    </div>
  );
}

/**
 * Parks map with a built-in fallback: with a real Google key it renders the
 * interactive map; otherwise it shows a coordinate-based preview plus the
 * searchable park list, so discovery never depends on an external key.
 */
export function PensacolaParksMap({
  parks,
  selectedParkId,
  activeParkId,
  onParkSelect,
  compact = false,
}: ParksMapProps) {
  const [query, setQuery] = useState("");
  const apiKey = getGoogleMapsClientKey();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return parks;
    return parks.filter((park) =>
      `${park.name} ${park.city ?? ""}`.toLowerCase().includes(q),
    );
  }, [parks, query]);

  const all = [...parks];
  const lats = all.map((park) => park.latitude);
  const lngs = all.map((park) => park.longitude);
  const bounds = {
    minLat: Math.min(...(lats.length ? lats : [PENSACOLA_CENTER.lat])),
    maxLat: Math.max(...(lats.length ? lats : [PENSACOLA_CENTER.lat])),
    minLng: Math.min(...(lngs.length ? lngs : [PENSACOLA_CENTER.lng])),
    maxLng: Math.max(...(lngs.length ? lngs : [PENSACOLA_CENTER.lng])),
  };

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <TextInput
          aria-label="Search parks"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search parks..."
          className="pl-10"
        />
      </div>

      {apiKey ? (
        <>
          <div className="h-[340px] overflow-hidden rounded-2xl border border-slate-200">
            <APIProvider apiKey={apiKey}>
              <Map
                defaultCenter={PENSACOLA_CENTER}
                defaultZoom={12}
                gestureHandling="greedy"
                disableDefaultUI
                mapId={getConfiguredMapId() ?? "DEMO_MAP_ID"}
                style={{ width: "100%", height: "100%" }}
              >
                {filtered.map((park) => (
                  <AdvancedMarker
                    key={park.id}
                    position={{ lat: park.latitude, lng: park.longitude }}
                    onClick={() => onParkSelect(park)}
                  >
                    <Pin
                      background={park.id === selectedParkId ? "#2563eb" : park.id === activeParkId ? "#3b82f6" : "#059669"}
                      borderColor="#ffffff"
                      glyphColor="#ffffff"
                      scale={park.id === activeParkId ? 1.2 : 1}
                    />
                  </AdvancedMarker>
                ))}
              </Map>
            </APIProvider>
          </div>
          <ParkButtons parks={filtered} selectedParkId={selectedParkId} onParkSelect={onParkSelect} />
        </>
      ) : (
        <>
          <div
            className="relative h-44 overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-blue-50 via-white to-emerald-50"
            role="img"
            aria-label={`Map preview of ${filtered.length} parks`}
          >
            {filtered.map((park) => {
              const left = bounds.maxLng === bounds.minLng ? 50 : ((park.longitude - bounds.minLng) / (bounds.maxLng - bounds.minLng)) * 88 + 6;
              const top = bounds.maxLat === bounds.minLat ? 50 : ((bounds.maxLat - park.latitude) / (bounds.maxLat - bounds.minLat)) * 78 + 8;
              const isSelected = park.id === selectedParkId;
              return (
                <button
                  key={park.id}
                  type="button"
                  title={park.name}
                  aria-label={park.name}
                  onClick={() => onParkSelect(park)}
                  style={{ left: `${left}%`, top: `${top}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-full transition ${
                    isSelected ? "z-10 scale-125 text-blue-600" : "text-slate-400 hover:scale-110 hover:text-blue-500"
                  }`}
                >
                  <MapPin className="h-5 w-5 fill-current" strokeWidth={1.5} />
                </button>
              );
            })}
            <span className="absolute bottom-2 right-3 text-[10px] font-medium text-slate-400">
              {filtered.length} parks · schematic preview
            </span>
          </div>
          {!compact ? (
            <ParkButtons parks={filtered} selectedParkId={selectedParkId} onParkSelect={onParkSelect} />
          ) : (
            <ParkButtons parks={filtered.slice(0, 12)} selectedParkId={selectedParkId} onParkSelect={onParkSelect} />
          )}
        </>
      )}
    </div>
  );
}
