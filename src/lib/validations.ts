import { z } from "zod";
import { SKILL_LEVELS } from "./sports";

const sportEnum = z.enum([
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
]);
const skillEnum = z.enum(SKILL_LEVELS);

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Enter a valid email").max(200),
  password: z.string().min(6, "Password must be at least 6 characters").max(200),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email").max(200),
  password: z.string().min(1, "Password is required").max(200),
});

const isoDate = /^\d{4}-\d{2}-\d{2}/;

export const onboardingSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80).optional(),
  avatarUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (value) => value === "" || /^https?:\/\//i.test(value) || value.startsWith("/"),
      "Avatar must be an http(s) URL or an uploaded path",
    )
    .optional(),
  dateOfBirth: z
    .string()
    .trim()
    .refine((value) => isoDate.test(value) && !Number.isNaN(new Date(value).getTime()), "Enter a valid date of birth"),
  city: z.string().trim().min(2, "City is required").max(100),
  state: z.string().trim().min(2, "State is required").max(60),
  favoriteSports: z.array(sportEnum).min(1, "Pick at least one sport").max(10),
  skillLevels: z.record(z.string(), skillEnum).optional(),
  preferredDistanceMiles: z.coerce.number().int().min(1).max(200),
  notifyEmail: z.boolean().optional(),
  notifyPush: z.boolean().optional(),
  notifyInApp: z.boolean().optional(),
});

export const createGameSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters")
    .max(120, "Title must be 120 characters or fewer"),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be 2000 characters or fewer")
    .optional(),
  sport: sportEnum,
  location: z.string().trim().min(2, "Location is required").max(120).optional(),
  address: z.string().trim().max(300).optional(),
  parkId: z.string().trim().min(1, "Select a Pensacola park").max(120),
  parkName: z.string().trim().min(1, "Select a Pensacola park").max(160).optional(),
  placeId: z.string().trim().max(300).optional(),
  latitude: z.coerce.number().optional(),
  longitude: z.coerce.number().optional(),
  dateTime: z.string().trim().min(1, "Date and time are required"),
  durationMinutes: z.coerce.number().int().min(15).max(600).optional(),
  maxPlayers: z.coerce.number().int().min(2).max(100),
  minPlayers: z.coerce.number().int().min(2).max(100).optional(),
  skillLevel: skillEnum,
  format: z.string().trim().max(40).optional(),
  ageMin: z.coerce.number().int().min(18).max(99).optional(),
  ageMax: z.coerce.number().int().min(18).max(99).optional(),
  isPrivate: z.boolean().optional(),
  recurringRule: z.enum(["NONE", "WEEKLY", "BIWEEKLY"]).optional(),
  recurringUntil: z.string().trim().optional().nullable(),
  equipment: z.string().trim().max(500).optional(),
  rules: z.string().trim().max(1500).optional(),
  parkingInfo: z.string().trim().max(500).optional(),
  meetingPoint: z.string().trim().max(200).optional(),
});

export const updateGameSchema = createGameSchema.partial().extend({
  status: z.enum(["DRAFT", "OPEN", "FULL", "IN_PROGRESS", "COMPLETED", "CANCELLED"]).optional(),
});

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name must be 80 characters or fewer")
    .optional(),
  bio: z.string().trim().max(500, "Bio must be 500 characters or fewer").optional(),
  location: z
    .string()
    .trim()
    .max(120, "Location must be 120 characters or fewer")
    .optional(),
  avatarUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (value) => value === "" || /^https?:\/\//i.test(value) || value.startsWith("/"),
      "Avatar must be an http(s) URL",
    )
    .optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(60).optional(),
  favoriteSports: z.array(sportEnum).max(10).optional(),
  skillLevels: z.record(z.string(), skillEnum).optional(),
  preferredDistanceMiles: z.coerce.number().int().min(1).max(200).optional(),
  notifyEmail: z.boolean().optional(),
  notifyPush: z.boolean().optional(),
  notifyInApp: z.boolean().optional(),
  profileVisibility: z.enum(["PUBLIC", "FRIENDS", "PRIVATE"]).optional(),
  dateOfBirth: z.string().trim().optional(),
});

export const gameFiltersSchema = z.object({
  sport: z.string().optional(),
  location: z.string().optional(),
  q: z.string().optional(),
  parkId: z.string().optional(),
  skillLevel: z.string().optional(),
  format: z.string().optional(),
  date: z.string().optional(),
  timeOfDay: z.string().optional(),
  available: z.string().optional(),
  age: z.string().optional(),
  maxDistance: z.string().optional(),
  lat: z.string().optional(),
  lng: z.string().optional(),
});

export const friendRequestSchema = z.object({
  userId: z.string().trim().min(1).optional(),
  email: z.string().trim().email().optional(),
}).refine((value) => value.userId || value.email, "Provide a player id or email");

export const directMessageSchema = z.object({
  recipientId: z.string().trim().min(1),
  body: z.string().trim().min(1, "Message cannot be empty").max(2000),
});

export const gameInviteSchema = z.object({
  userId: z.string().trim().min(1).max(120).optional(),
  userIds: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  email: z.string().trim().email().max(200).optional(),
  emails: z.array(z.string().trim().email().max(200)).max(20).optional(),
}).refine((value) => Boolean(value.userId || value.userIds?.length || value.email || value.emails?.length), "Choose at least one friend to invite");

export const chatMessageSchema = z.object({
  body: z.string().trim().min(1, "Message cannot be empty").max(1000),
});

export const teamSchema = z.object({
  name: z.string().trim().min(2, "Team name must be at least 2 characters").max(80),
  sport: sportEnum,
  description: z.string().trim().max(500).optional(),
  logoUrl: z
    .string()
    .trim()
    .max(500)
    .refine((value) => value === "" || /^https?:\/\//i.test(value), "Logo must be an http(s) URL")
    .optional(),
});

export const postSchema = z.object({
  body: z.string().trim().min(2, "Write something first").max(1000),
  sport: z.union([sportEnum, z.literal("")]).optional(),
});

export const reportSchema = z.object({
  targetType: z.enum(["USER", "GAME", "POST", "MESSAGE", "TEAM"]),
  targetId: z.string().trim().min(1),
  reason: z.string().trim().min(2, "Choose a reason").max(120),
  details: z.string().trim().max(1000).optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email"),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, "Invalid reset token"),
  password: z.string().min(6, "Password must be at least 6 characters").max(200),
});

export const gameManagementSchema = z.object({
  action: z.enum(["start", "complete", "publish-results", "cancel", "reopen"]),
  scoreA: z.coerce.number().int().min(0).max(999).optional(),
  scoreB: z.coerce.number().int().min(0).max(999).optional(),
  winningSide: z.enum(["A", "B", "DRAW"]).optional(),
});

export const participantUpdateSchema = z.object({
  action: z.enum(["check-in", "remove", "assign-team", "attendance", "promote"]),
  team: z.enum(["A", "B"]).optional().nullable(),
  attendance: z.enum(["UNKNOWN", "PRESENT", "ABSENT", "LATE"]).optional(),
});
