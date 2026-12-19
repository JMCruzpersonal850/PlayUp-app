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
    Basketball: "\u{1F3C0}",
    Soccer: "\u26BD",
    Tennis: "\u{1F3BE}",
    Volleyball: "\u{1F3D0}",
    Pickleball: "\u{1F3D3}",
    Football: "\u{1F3C8}",
    Baseball: "\u26BE",
    Running: "\u{1F3C3}",
    "Ultimate Frisbee": "\u{1F94F}",
    Other: "\u{1F3C5}",
  };
  return map[sport] ?? "\u{1F3AF}";
}
