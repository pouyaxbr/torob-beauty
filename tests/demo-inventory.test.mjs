import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initialInventory,
  managedSlots,
  putSlot,
  changeSlot,
  scheduleKey,
} from "../src/lib/booking/demo-inventory.ts";
const base = {
  time: "09:00",
  duration: 60,
  price: 850000,
  available: true,
  state: "open",
};
test("reject overlapping sessions and invalid amounts, allow adjacent sessions", () => {
  assert.throws(() => putSlot([base], { ...base, time: "09:30" }), /تداخل/);
  assert.equal(putSlot([base], { ...base, time: "10:00" }).length, 2);
  assert.throws(() => putSlot([], { ...base, price: -1 }), /قیمت/);
  assert.throws(
    () => putSlot([], { ...base, time: "23:30", duration: 60 }),
    /ساعت/,
  );
});
test("a manual reservation removes availability and rejects a second reservation", () => {
  const booked = changeSlot([base], "09:00", "reserved", "phone");
  assert.equal(booked[0].available, false);
  assert.equal(booked[0].source, "phone");
  assert.throws(
    () => changeSlot(booked, "09:00", "reserved", "onsite"),
    /آزاد نیست/,
  );
  assert.throws(
    () => putSlot(booked, { ...base, price: 950000 }, "09:00"),
    /رزروشده/,
  );
  assert.equal(changeSlot(booked, "09:00", "open")[0].available, true);
});
test("closed sessions are not bookable; fixture reservations cannot be reopened", () => {
  const closed = changeSlot([base], "09:00", "closed");
  assert.equal(closed[0].available, false);
  assert.throws(
    () => changeSlot(closed, "09:00", "reserved", "phone"),
    /آزاد نیست/,
  );
  assert.throws(
    () =>
      changeSlot(
        [{ ...base, fixture: true, state: "reserved", available: false }],
        "09:00",
        "open",
      ),
    /اولیه نمونه/,
  );
});
test("overrides are isolated by venue, date and court", () => {
  const venue = initialInventory.venues[0],
    court = venue.courts[0];
  const date = "2026-12-01";
  const data = {
    ...initialInventory,
    schedules: {
      [scheduleKey(venue.id, date, court.id)]: [{ ...base, price: 333000 }],
    },
  };
  assert.equal(
    managedSlots(data, venue, date, court.sport, court.id)[0].price,
    333000,
  );
  assert.notEqual(
    managedSlots(data, venue, "2026-12-02", court.sport, court.id)[0].price,
    333000,
  );
  assert.notEqual(
    managedSlots(
      data,
      venue,
      date,
      venue.courts[1].sport,
      venue.courts[1].id,
    )[0].price,
    333000,
  );
});
