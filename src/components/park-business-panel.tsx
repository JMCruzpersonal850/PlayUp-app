"use client";

import { ExternalLink, MapPin, Phone, Star } from "lucide-react";
import type { PensacolaPark } from "@/lib/parks";
import type { ParkListing } from "@/components/pensacola-parks-map";
import { PrimaryButton } from "@/components/ui";

type ParkBusinessPanelProps = {
  park: PensacolaPark;
  listing: ParkListing | null;
  loading: boolean;
  error?: string;
  selected: boolean;
  hasGoogleApiKey: boolean;
  onSelect: () => void;
};

export function ParkBusinessPanel({
  park,
  listing,
  loading,
  error,
  selected,
  hasGoogleApiKey,
  onSelect,
}: ParkBusinessPanelProps) {
  const mapsUrl =
    listing?.googleMapsUri ??
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${park.name} ${park.city ?? "Pensacola"} ${park.state ?? "FL"}`)}`;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">Selected venue</p>
          <h3 className="mt-1 text-lg font-semibold text-slate-900">{park.name}</h3>
          <p className="text-sm text-slate-500">
            {park.city ?? "Pensacola"}, {park.state ?? "FL"} public park
          </p>
        </div>
        {selected ? (
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">Selected</span>
        ) : null}
      </div>

      {loading ? (
        <div className="space-y-2">
          <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
          <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
        </div>
      ) : error ? (
        <p className="text-sm text-rose-600">{error}</p>
      ) : (
        <div className="space-y-3">
          {listing?.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={listing.photoUrl} alt={listing.name} className="h-36 w-full rounded-xl object-cover" />
          ) : (
            <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-sm text-slate-500">
              {hasGoogleApiKey ? "No Google photo available" : "Public park · photo not available"}
            </div>
          )}
          <div className="space-y-1.5 text-sm text-slate-700">
            <p className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              {listing?.formattedAddress ?? `${park.name}, ${park.city ?? "Pensacola"}, ${park.state ?? "FL"}`}
            </p>
            {listing?.rating ? (
              <p className="flex items-center gap-1.5">
                <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                {listing.rating.toFixed(1)}
                {listing.userRatingCount ? (
                  <span className="text-slate-500">({listing.userRatingCount.toLocaleString()} reviews)</span>
                ) : null}
              </p>
            ) : null}
            {listing?.phoneNumber ? (
              <p className="flex items-center gap-1.5">
                <Phone className="h-4 w-4 text-slate-400" />
                {listing.phoneNumber}
              </p>
            ) : null}
          </div>
          {listing?.openingHours?.length ? (
            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
              <p className="mb-1 font-semibold text-slate-800">Hours</p>
              {listing.openingHours.slice(0, 3).map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          ) : null}
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <PrimaryButton type="button" onClick={onSelect} className="px-4 py-2 text-xs">
          {selected ? "Park selected" : "Use this park"}
        </PrimaryButton>
        <a
          href={mapsUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          View on Google
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}
