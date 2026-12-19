export const SPORTS = [
  "Basketball",
  "Soccer",
  "Tennis",
  "Volleyball",
  "Pickleball",
  "Football",
  "Baseball",
  "Running",
  "Ultimate Frisbee",
  "Other",
] as const;

export const SKILL_LEVELS = [
  "All levels",
  "Beginner",
  "Intermediate",
  "Advanced",
  "Competitive",
] as const;

export type Sport = (typeof SPORTS)[number];
export type SkillLevel = (typeof SKILL_LEVELS)[number];

export type SportConfig = {
  slug: string;
  name: Sport;
  icon: string;
  minTeamSize: number;
  maxTeamSize: number;
  defaultMaxPlayers: number;
  defaultMinPlayers: number;
  formats: string[];
  /** Whether the game is decided by a numeric score between two sides. */
  scored: boolean;
  scoreLabel?: string;
  sortOrder: number;
};

/**
 * Sport catalogue. Adding a sport here (plus a DB row in sports) makes it
 * available in hosting, discovery and profiles. Game formats, roster limits
 * and scoring behaviour are per-sport instead of hardcoded in the UI.
 */
export const SPORT_CONFIGS: Record<string, SportConfig> = {
  Basketball: {
    slug: "basketball",
    name: "Basketball",
    icon: "\u{1F3C0}",
    minTeamSize: 1,
    maxTeamSize: 5,
    defaultMaxPlayers: 10,
    defaultMinPlayers: 4,
    formats: ["Pickup", "3v3", "4v4", "5v5"],
    scored: true,
    scoreLabel: "Points",
    sortOrder: 1,
  },
  Soccer: {
    slug: "soccer",
    name: "Soccer",
    icon: "\u26BD",
    minTeamSize: 4,
    maxTeamSize: 11,
    defaultMaxPlayers: 14,
    defaultMinPlayers: 8,
    formats: ["Pickup", "5v5", "7v7", "11v11"],
    scored: true,
    scoreLabel: "Goals",
    sortOrder: 2,
  },
  Tennis: {
    slug: "tennis",
    name: "Tennis",
    icon: "\u{1F3BE}",
    minTeamSize: 1,
    maxTeamSize: 2,
    defaultMaxPlayers: 4,
    defaultMinPlayers: 2,
    formats: ["Singles", "Doubles", "Rotating doubles"],
    scored: true,
    scoreLabel: "Sets / games",
    sortOrder: 3,
  },
  Volleyball: {
    slug: "volleyball",
    name: "Volleyball",
    icon: "\u{1F3D0}",
    minTeamSize: 2,
    maxTeamSize: 6,
    defaultMaxPlayers: 12,
    defaultMinPlayers: 6,
    formats: ["Pickup", "4v4", "6v6"],
    scored: true,
    scoreLabel: "Sets",
    sortOrder: 4,
  },
  Pickleball: {
    slug: "pickleball",
    name: "Pickleball",
    icon: "\u{1F3D3}",
    minTeamSize: 1,
    maxTeamSize: 2,
    defaultMaxPlayers: 8,
    defaultMinPlayers: 4,
    formats: ["Singles", "Doubles", "Rotating doubles"],
    scored: true,
    scoreLabel: "Points",
    sortOrder: 5,
  },
  Football: {
    slug: "football",
    name: "Football",
    icon: "\u{1F3C8}",
    minTeamSize: 4,
    maxTeamSize: 11,
    defaultMaxPlayers: 14,
    defaultMinPlayers: 8,
    formats: ["Pickup", "5v5", "7v7", "11v11"],
    scored: true,
    scoreLabel: "Points",
    sortOrder: 6,
  },
  Baseball: {
    slug: "baseball",
    name: "Baseball",
    icon: "\u26BE",
    minTeamSize: 6,
    maxTeamSize: 9,
    defaultMaxPlayers: 18,
    defaultMinPlayers: 12,
    formats: ["Pickup", "Scrimmage", "9v9"],
    scored: true,
    scoreLabel: "Runs",
    sortOrder: 7,
  },
  Running: {
    slug: "running",
    name: "Running",
    icon: "\u{1F3C3}",
    minTeamSize: 1,
    maxTeamSize: 1,
    defaultMaxPlayers: 20,
    defaultMinPlayers: 2,
    formats: ["Group run", "5K", "10K", "Intervals"],
    scored: false,
    sortOrder: 8,
  },
  "Ultimate Frisbee": {
    slug: "ultimate-frisbee",
    name: "Ultimate Frisbee",
    icon: "\u{1F94F}",
    minTeamSize: 5,
    maxTeamSize: 7,
    defaultMaxPlayers: 14,
    defaultMinPlayers: 10,
    formats: ["Pickup", "5v5", "7v7"],
    scored: true,
    scoreLabel: "Points",
    sortOrder: 9,
  },
  Other: {
    slug: "other",
    name: "Other",
    icon: "\u{1F3C5}",
    minTeamSize: 1,
    maxTeamSize: 10,
    defaultMaxPlayers: 10,
    defaultMinPlayers: 2,
    formats: ["Pickup", "Open play"],
    scored: true,
    scoreLabel: "Score",
    sortOrder: 10,
  },
};

export function getSportConfig(sport: string): SportConfig {
  return SPORT_CONFIGS[sport] ?? SPORT_CONFIGS.Other;
}

export function getSportFormats(sport: string): string[] {
  return getSportConfig(sport).formats;
}

export function sportIcon(sport: string): string {
  return getSportConfig(sport).icon;
}

/** Sports offered by each Pensacola park (shared by park pages and hosting). */
export const PARK_SPORTS: Record<string, string[]> = {
  "bayview-park": ["Basketball", "Tennis", "Volleyball", "Running"],
  "roger-scott-athletic-complex": ["Soccer", "Football", "Baseball", "Running"],
  "seville-square": ["Tennis", "Running"],
  "community-maritime-park": ["Pickleball", "Volleyball", "Running", "Soccer"],
  "palazzo-city-park": ["Basketball", "Volleyball", "Running"],
  "corry-field-stadium": ["Football", "Soccer", "Baseball"],
  "pensacola-beach": ["Volleyball", "Running", "Ultimate Frisbee"],
  "shoreline-park": ["Running", "Basketball", "Tennis"],
  "summit-boulevard-recreation-center": ["Basketball", "Volleyball", "Pickleball"],
  "gull-point-park": ["Basketball", "Tennis", "Running"],
  "carpenter-creek-park": ["Running", "Soccer"],
  "fountain-park": ["Running", "Tennis"],
  "naval-aviation-national-museum": ["Running", "Ultimate Frisbee"],
  "pensacola-lighthouse": ["Running"],
  "sanders-beach": ["Volleyball", "Running"],
  "ashton-innisfree-park": ["Soccer", "Football", "Running"],
  "don-sutton-park": ["Basketball", "Pickleball", "Tennis"],
  "miranda-park": ["Basketball", "Running"],
  "fred-wesley-park": ["Basketball", "Pickleball"],
  "east-hill-park": ["Basketball", "Tennis", "Running"],
};

/** Fallback when a park has no explicit sport mapping yet. */
export function getParkSports(parkId: string, parkSportsJson = "[]"): string[] {
  try {
    const stored = JSON.parse(parkSportsJson) as unknown;
    if (Array.isArray(stored) && stored.length > 0) {
      return stored.filter((value): value is string => typeof value === "string");
    }
  } catch {
    // fall through to defaults
  }
  return PARK_SPORTS[parkId] ?? ["Basketball", "Running", "Other"];
}

export const AGE_MIN = 18;
