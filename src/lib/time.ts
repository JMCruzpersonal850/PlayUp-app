export const PENSACOLA_TIME_ZONE = "America/Chicago";

function getZoneOffsetMs(instant: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);

  const values: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== "literal") values[part.type] = Number(part.value);
  }

  const hour = values.hour === 24 ? 0 : values.hour;
  const asUtc = Date.UTC(
    values.year,
    values.month - 1,
    values.day,
    hour,
    values.minute,
    values.second,
  );

  return asUtc - instant.getTime();
}

/**
 * Reads a venue-local wall time such as `2030-06-15T18:30` as Pensacola
 * (America/Chicago) time and returns the matching UTC instant. Parsing a
 * datetime-local value with `new Date()` would otherwise use the server's
 * timezone, which is UTC on Vercel and wrong for players in Pensacola.
 */
export function parsePensacolaDateTime(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] ?? "0");

  if (hour > 23 || minute > 59 || second > 59) return null;

  const wallAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  const check = new Date(wallAsUtc);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day ||
    check.getUTCHours() !== hour ||
    check.getUTCMinutes() !== minute
  ) {
    return null;
  }

  const firstOffset = getZoneOffsetMs(check, PENSACOLA_TIME_ZONE);
  let result = new Date(wallAsUtc - firstOffset);
  const correctedOffset = getZoneOffsetMs(result, PENSACOLA_TIME_ZONE);
  if (correctedOffset !== firstOffset) {
    result = new Date(wallAsUtc - correctedOffset);
  }

  return result;
}

const gameDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: PENSACOLA_TIME_ZONE,
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZoneName: "short",
});

export function formatGameDate(date: string | Date) {
  const value = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(value.getTime())) return "Date to be announced";

  const parts = gameDateFormatter.formatToParts(value);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${get("weekday")}, ${get("month")} ${get("day")} at ${get("hour")}:${get("minute")} ${get("dayPeriod")} ${get("timeZoneName")}`;
}

export function isPastDate(date: Date): boolean {
  return date.getTime() < Date.now();
}

export function formatRelativeDate(date: string | Date) {
  const value = typeof date === "string" ? new Date(date) : date;
  const diffMs = value.getTime() - Date.now();
  if (Number.isNaN(diffMs) || diffMs <= 0) return "Started";

  const minutes = Math.round(diffMs / 60000);
  if (minutes < 1) return "in less than a minute";
  if (minutes < 60) return `in ${minutes} minute${minutes === 1 ? "" : "s"}`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `in ${hours} hour${hours === 1 ? "" : "s"}`;

  const days = Math.round(hours / 24);
  return `in ${days} day${days === 1 ? "" : "s"}`;
}

/** Default datetime-local value: two days from now at 6:00 PM Pensacola time. */
export function defaultPensacolaDateTime(now = new Date()) {
  const target = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PENSACOLA_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(target);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${get("year")}-${get("month")}-${get("day")}T18:00`;
}
