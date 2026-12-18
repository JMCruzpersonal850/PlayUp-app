import assert from "node:assert/strict";
import { test } from "node:test";
import {
  defaultPensacolaDateTime,
  formatGameDate,
  formatRelativeDate,
  parsePensacolaDateTime,
} from "../src/lib/time";

test("parses summer wall time as Central Daylight Time", () => {
  const parsed = parsePensacolaDateTime("2030-06-15T18:30");
  assert.ok(parsed);
  assert.equal(parsed.toISOString(), "2030-06-15T23:30:00.000Z");
});

test("parses winter wall time as Central Standard Time", () => {
  const parsed = parsePensacolaDateTime("2030-01-15T18:30");
  assert.ok(parsed);
  assert.equal(parsed.toISOString(), "2030-01-16T00:30:00.000Z");
});

test("parses optional seconds and rejects malformed or overflowing dates", () => {
  assert.equal(
    parsePensacolaDateTime("2030-06-15T18:30:45")?.toISOString(),
    "2030-06-15T23:30:45.000Z",
  );
  assert.equal(parsePensacolaDateTime("2030-02-31T10:00"), null);
  assert.equal(parsePensacolaDateTime("2030-06-15T24:00"), null);
  assert.equal(parsePensacolaDateTime("2030-06-15"), null);
  assert.equal(parsePensacolaDateTime("tomorrow"), null);
  assert.equal(parsePensacolaDateTime(""), null);
});

test("formats game dates in Pensacola time regardless of server timezone", () => {
  assert.equal(
    formatGameDate("2030-06-15T23:30:00.000Z"),
    "Sat, Jun 15 at 6:30 PM CDT",
  );
  assert.equal(
    formatGameDate("2030-01-16T00:30:00.000Z"),
    "Tue, Jan 15 at 6:30 PM CST",
  );
  assert.equal(formatGameDate("not-a-date"), "Date to be announced");
});

test("formats relative dates", () => {
  assert.equal(formatRelativeDate("2020-01-01T00:00:00.000Z"), "Started");
  assert.equal(
    formatRelativeDate(new Date(Date.now() + 10_000).toISOString()),
    "in less than a minute",
  );
  assert.equal(
    formatRelativeDate(new Date(Date.now() + 2 * 3600 * 1000 + 5_000).toISOString()),
    "in 2 hours",
  );
  assert.equal(
    formatRelativeDate(new Date(Date.now() + 3 * 86400 * 1000 + 5_000).toISOString()),
    "in 3 days",
  );
});

test("default game time is two days ahead at 6 PM Central", () => {
  assert.equal(
    defaultPensacolaDateTime(new Date("2030-06-15T23:30:00.000Z")),
    "2030-06-17T18:00",
  );
});
