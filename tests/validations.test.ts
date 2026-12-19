import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createGameSchema,
  gameInviteSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from "../src/lib/validations";

const validGame = {
  title: "  Sunset 5v5 at Bayview  ",
  description: "Bring a light and dark jersey.",
  sport: "Basketball",
  location: "Pensacola, FL",
  address: "Bayview Park, Pensacola, FL",
  parkId: "bayview-park",
  parkName: "Bayview Park",
  placeId: "ChIJ-test",
  latitude: 30.432782,
  longitude: -87.190504,
  dateTime: "2030-06-15T18:30",
  maxPlayers: 10,
  skillLevel: "Intermediate",
};

test("createGameSchema accepts a valid game and trims text", () => {
  const parsed = createGameSchema.parse(validGame);
  assert.equal(parsed.title, "Sunset 5v5 at Bayview");
  assert.equal(parsed.maxPlayers, 10);
});

test("createGameSchema rejects bad sports, sizes, and roster limits", () => {
  assert.equal(createGameSchema.safeParse({ ...validGame, sport: "Quidditch" }).success, false);
  assert.equal(createGameSchema.safeParse({ ...validGame, maxPlayers: 1 }).success, false);
  assert.equal(createGameSchema.safeParse({ ...validGame, maxPlayers: 101 }).success, false);
  assert.equal(createGameSchema.safeParse({ ...validGame, maxPlayers: 4.5 }).success, false);
  assert.equal(createGameSchema.safeParse({ ...validGame, title: "x" }).success, false);
  assert.equal(createGameSchema.safeParse({ ...validGame, title: "x".repeat(121) }).success, false);
  assert.equal(createGameSchema.safeParse({ ...validGame, parkId: "" }).success, false);
  assert.equal(createGameSchema.safeParse({ ...validGame, dateTime: "" }).success, false);
});

test("auth and profile schemas enforce basic limits", () => {
  assert.equal(
    registerSchema.safeParse({ name: "A", email: "a@example.com", password: "password123" }).success,
    false,
  );
  assert.equal(
    registerSchema.safeParse({ name: "Alex", email: "not-an-email", password: "password123" }).success,
    false,
  );
  assert.equal(
    registerSchema.safeParse({ name: "Alex", email: "alex@example.com", password: "123" }).success,
    false,
  );
  assert.equal(loginSchema.safeParse({ email: "alex@example.com", password: "" }).success, false);
  assert.equal(
    updateProfileSchema.safeParse({ name: "Alex", bio: "x".repeat(501) }).success,
    false,
  );
});

test("game invite schema rejects malformed and oversized recipient batches", () => {
  assert.equal(gameInviteSchema.safeParse({ email: "not-an-email" }).success, false);
  assert.equal(gameInviteSchema.safeParse({ userIds: Array.from({ length: 21 }, (_, i) => `u${i}`) }).success, false);
  assert.equal(gameInviteSchema.safeParse({ emails: ["person@example.com"] }).success, true);
});
