// Run with: node --test tests/*.test.mjs  (Node 22.18 or newer)
import assert from "node:assert/strict";
import { test } from "node:test";
import { formatChartDate, formatEasternTime } from "../src/lib/chartTime.ts";

const utc = (iso) => Date.parse(iso) / 1000;

test("intraday times are New York time, in standard and daylight time", () => {
  assert.equal(formatEasternTime(utc("2026-12-22T14:30:00Z")), "9:30 AM");
  assert.equal(formatEasternTime(utc("2026-12-22T17:00:00Z")), "12:00 PM");
  assert.equal(formatEasternTime(utc("2026-07-01T19:55:00Z")), "3:55 PM");
});

test("date labels cover all three time shapes", () => {
  assert.equal(formatChartDate("2026-12-22"), "22 Dec '26");
  assert.equal(formatChartDate(utc("2026-12-07T14:30:00Z")), "07 Dec '26");
  assert.equal(formatChartDate({ year: 2027, month: 1, day: 4 }), "04 Jan '27");
});
