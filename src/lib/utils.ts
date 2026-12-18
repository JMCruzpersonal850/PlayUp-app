export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

/** Only allow same-origin paths for post-login redirects. */
export function safeNextPath(
  value: string | null | undefined,
  fallback = "/dashboard",
) {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    trimmed.startsWith("/api/") ||
    trimmed.startsWith("/login") ||
    trimmed.startsWith("/register")
  ) {
    return fallback;
  }
  return trimmed;
}

export function sportEmoji(sport: string) {
  const map: Record<string, string> = {
    Basketball: "🏀",
    Soccer: "⚽",
    Tennis: "🎾",
    Volleyball: "🏐",
    Pickleball: "🏓",
    Football: "🏈",
    Baseball: "⚾",
    Running: "🏃",
    "Ultimate Frisbee": "🥏",
    Other: "🎯",
  };
  return map[sport] ?? "🎯";
}
