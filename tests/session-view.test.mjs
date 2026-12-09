import { test } from "node:test";
import assert from "node:assert/strict";
import {
  sessionSummary,
  filterSessions,
  emptySessionFilters,
  sessionEnd,
} from "../src/lib/booking/session-view.ts";
const slots = [
  {
    time: "08:00",
    duration: 90,
    price: 900000,
    state: "reserved",
    source: "phone",
  },
  { time: "09:30", duration: 60, price: 700000, state: "open" },
  { time: "10:30", duration: 90, price: 800000, state: "open" },
  { time: "12:00", duration: 60, price: 750000, state: "closed" },
];
test("manager day summary counts only open slots, preserving mixed durations and empty days", () => {
  assert.deepEqual(sessionSummary(slots), {
    count: 2,
    minimum: 700000,
    from: 570,
    to: 720,
    ready: true,
  });
  assert.deepEqual(sessionSummary([]), {
    count: 0,
    minimum: null,
    from: null,
    to: null,
    ready: true,
  });
  assert.equal(sessionEnd(slots[0]), 570);
});
test("session filters combine states, reservation sources, complete time intervals and price", () => {
  assert.equal(filterSessions(slots, emptySessionFilters).length, 4);
  assert.deepEqual(
    filterSessions(slots, {
      ...emptySessionFilters,
      states: ["open"],
      time: [570, 720],
      price: [750000, 900000],
    }).map((slot) => slot.time),
    ["10:30"],
  );
  assert.deepEqual(
    filterSessions(slots, {
      ...emptySessionFilters,
      sources: ["phone"],
      states: ["reserved", "open"],
    }).map((slot) => slot.time),
    ["08:00"],
  );
  assert.equal(
    filterSessions(slots, { ...emptySessionFilters, time: [540, 660] }).some(
      (slot) => slot.time === "08:00",
    ),
    false,
  );
  assert.equal(slots.length, 4);
});
