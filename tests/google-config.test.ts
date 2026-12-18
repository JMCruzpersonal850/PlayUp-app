import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getConfiguredMapId,
  isConfiguredGoogleKey,
} from "../src/lib/google-config";

test("rejects missing and placeholder Google keys", () => {
  assert.equal(isConfiguredGoogleKey(undefined), false);
  assert.equal(isConfiguredGoogleKey(""), false);
  assert.equal(isConfiguredGoogleKey("your-google-maps-javascript-api-key"), false);
  assert.equal(isConfiguredGoogleKey("AIza-short"), false);
});

test("accepts real-looking Google API keys", () => {
  assert.equal(isConfiguredGoogleKey(`AIza${"x".repeat(35)}`), true);
});

test("ignores placeholder map IDs", () => {
  const previous = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID;
  try {
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID = "your-google-map-id";
    assert.equal(getConfiguredMapId(), undefined);

    process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID = "demo-map-123";
    assert.equal(getConfiguredMapId(), "demo-map-123");

    delete process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID;
    assert.equal(getConfiguredMapId(), undefined);
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID;
    else process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID = previous;
  }
});
