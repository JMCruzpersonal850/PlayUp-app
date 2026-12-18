import assert from "node:assert/strict";
import { test } from "node:test";
import { safeNextPath, sportEmoji } from "../src/lib/utils";

test("safeNextPath allows only same-origin page paths", () => {
  assert.equal(safeNextPath(undefined), "/dashboard");
  assert.equal(safeNextPath("/games/abc"), "/games/abc");
  assert.equal(safeNextPath("/dashboard?tab=hosting"), "/dashboard?tab=hosting");
  assert.equal(safeNextPath("https://evil.example"), "/dashboard");
  assert.equal(safeNextPath("//evil.example/path"), "/dashboard");
  assert.equal(safeNextPath("/\\evil.example"), "/dashboard");
  assert.equal(safeNextPath("/api/games"), "/dashboard");
  assert.equal(safeNextPath("/login"), "/dashboard");
  assert.equal(safeNextPath("/register?next=/games"), "/dashboard");
  assert.equal(safeNextPath("games/abc"), "/dashboard");
});

test("sportEmoji covers every supported sport and falls back safely", () => {
  assert.equal(sportEmoji("Basketball"), "🏀");
  assert.equal(sportEmoji("Soccer"), "⚽");
  assert.equal(sportEmoji("Unknown Sport"), "🎯");
});
