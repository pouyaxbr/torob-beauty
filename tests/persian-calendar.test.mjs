import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calendarMonth,
  persianDate,
  shiftDate,
} from "../src/lib/booking/catalog.ts";

test("Persian calendar preserves leap day and crosses Nowruz correctly", () => {
  assert.deepEqual(persianDate("2025-03-20"), {
    year: 1403,
    month: 12,
    day: 30,
  });
  assert.deepEqual(persianDate("2025-03-21"), { year: 1404, month: 1, day: 1 });
  const leapMonth = calendarMonth("2025-03-20");
  assert.equal(leapMonth.days.length, 30);
  assert.equal(shiftDate(leapMonth.days.at(-1), 1), "2025-03-21");
});

test("calendar rows start on Saturday and every displayed day belongs to its month", () => {
  const month = calendarMonth("2026-11-29");
  assert.equal(persianDate(month.start).day, 1);
  assert.equal(month.offset, 1); // Azar 1405 starts on Sunday.
  assert.equal(month.days.length, 30);
  assert.equal(persianDate(shiftDate(month.days.at(-1), 1)).month, 10);
});

test("changing the time filter never changes the price or availability of a slot", async () => {
  const { slotsFor, venues } = await import("../src/lib/booking/catalog.ts");
  for (const venue of venues.filter((v) => v.connection !== "contact")) {
    const all = slotsFor(venue, "2026-12-01", "tennis", "all");
    for (const range of ["morning", "afternoon", "evening"]) {
      for (const slot of slotsFor(venue, "2026-12-01", "tennis", range)) {
        assert.deepEqual(
          slot,
          all.find((s) => s.time === slot.time),
        );
      }
    }
  }
});
