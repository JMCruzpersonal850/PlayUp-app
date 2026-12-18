import { z } from "zod";
import { SKILL_LEVELS, SPORTS } from "./constants";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Enter a valid email").max(200),
  password: z.string().min(6, "Password must be at least 6 characters").max(200),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email").max(200),
  password: z.string().min(1, "Password is required").max(200),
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
  sport: z.enum(SPORTS),
  location: z.string().trim().min(2, "Location is required").max(120),
  address: z.string().trim().max(300).optional(),
  parkId: z.string().trim().min(1, "Select a Pensacola park").max(120),
  parkName: z.string().trim().min(1, "Select a Pensacola park").max(160),
  placeId: z.string().trim().max(300).optional(),
  latitude: z.coerce.number(),
  longitude: z.coerce.number(),
  dateTime: z.string().trim().min(1, "Date and time are required"),
  maxPlayers: z.coerce.number().int().min(2).max(100),
  skillLevel: z.enum(SKILL_LEVELS),
});

export const updateProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name must be 80 characters or fewer"),
  bio: z.string().trim().max(500, "Bio must be 500 characters or fewer").optional(),
  location: z
    .string()
    .trim()
    .max(120, "Location must be 120 characters or fewer")
    .optional(),
});

export const gameFiltersSchema = z.object({
  sport: z.string().optional(),
  location: z.string().optional(),
  q: z.string().optional(),
});
