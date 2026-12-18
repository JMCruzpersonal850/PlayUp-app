// Real Google API keys start with "AIza" and are much longer than the
// placeholder values shipped in .env.example. Treat placeholders as missing
// so the park picker falls back to its list instead of loading a broken map.
export function isConfiguredGoogleKey(
  value: string | undefined | null,
): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  return trimmed.startsWith("AIza") && trimmed.length >= 30;
}

export function getGoogleMapsClientKey() {
  const value = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  return isConfiguredGoogleKey(value) ? value.trim() : undefined;
}

export function hasGoogleMapsClientKey() {
  return Boolean(getGoogleMapsClientKey());
}

export function getGooglePlacesKey() {
  const value =
    process.env.GOOGLE_MAPS_API_KEY ?? process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  return isConfiguredGoogleKey(value) ? value.trim() : undefined;
}

export function getConfiguredMapId() {
  const value = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID?.trim();
  if (!value || /^your-|placeholder|change-me/i.test(value)) return undefined;
  return value;
}
