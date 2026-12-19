import assert from "node:assert/strict";
import { test } from "node:test";
import { safeNextPath, sportEmoji } from "../src/lib/utils";
import { ageFromDob } from "../src/lib/api";
import { createHmac } from "node:crypto";
import { verifyStripeWebhook } from "../src/lib/stripe";
import { spawnSync } from "node:child_process";
import path from "node:path";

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

test("ageFromDob correctly handles birthdays not yet reached this year", () => {
  const beforeBirthday = new Date("2026-06-14T12:00:00.000Z");
  assert.equal(ageFromDob(new Date("2008-06-15T12:00:00.000Z"), beforeBirthday), 17);
  assert.equal(ageFromDob(new Date("2008-06-14T12:00:00.000Z"), beforeBirthday), 18);
});

test("Stripe webhook accepts any matching v1 signature and rejects malformed signatures", () => {
  const previousSecret = process.env.STRIPE_WEBHOOK_SECRET;
  process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
  const body = JSON.stringify({ id: "evt_test", type: "test.event", data: { object: {} } });
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = createHmac("sha256", "whsec_test").update(`${timestamp}.${body}`).digest("hex");
  try {
    assert.equal(verifyStripeWebhook(body, `t=${timestamp},v1=${"0".repeat(64)},v1=${signature}`)?.id, "evt_test");
    assert.equal(verifyStripeWebhook(body, `t=${timestamp},v1=${"z".repeat(64)}`), null);
    assert.equal(verifyStripeWebhook(body, `t=not-a-timestamp,v1=${signature}`), null);
  } finally {
    if (previousSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
    else process.env.STRIPE_WEBHOOK_SECRET = previousSecret;
  }
});

test("production seed refuses to run without explicit opt-in", () => {
  const seedPath = path.resolve(process.cwd(), "prisma/seed.ts");
  const result = spawnSync(process.execPath, ["--import", "tsx", seedPath], {
    cwd: process.cwd(),
    encoding: "utf8",
    env: { ...process.env, NODE_ENV: "production", PLAYUP_ALLOW_PRODUCTION_SEED: "" },
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Refusing to seed production data/);
});
