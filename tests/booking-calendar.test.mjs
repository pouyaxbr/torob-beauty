import { test } from "node:test";
import assert from "node:assert/strict";
import { applyInventoryAction } from "../src/lib/sport/inventory-actions.ts";
import {
  initialInventory,
  managedSlots,
  publicManagedSlots,
} from "../src/lib/sport/demo-inventory.ts";
import {
  calendarDates,
  bookingDateAllowed,
  themeColors,
} from "../src/lib/sport/club-calendar.ts";
const base = initialInventory.venues.find((v) => v.id === "sarv");
const venue = {
  ...base,
  siteSlug: "fixture-calendar",
  sports: ["tennis", "padel"],
  calendars: [],
  services: [],
};
const data = { ...initialInventory, venues: [venue], schedules: {} };
const calendar = {
  id: "calendar-fixture-test",
  name: "برنامه صبح",
  courtIds: [venue.courts[0].id],
  from: "2026-12-01",
  to: "2026-12-08",
  rows: [{ start: "08:00", end: "09:30", price: 500000, days: [2] }],
};
test("weekly template builds only matching weekdays, courts and prices, in a single action", () => {
  const next = applyInventoryAction(data, {
    type: "create-calendar",
    venueId: venue.id,
    calendar,
  });
  assert.equal(Object.keys(next.schedules).length, 2);
  const s = managedSlots(
    next,
    next.venues[0],
    "2026-12-01",
    "tennis",
    venue.courts[0].id,
  );
  assert.equal(s.length, 1);
  assert.equal(s[0].duration, 90);
  assert.equal(s[0].price, 500000);
  assert.equal(
    managedSlots(
      next,
      next.venues[0],
      "2026-12-02",
      "tennis",
      venue.courts[0].id,
    ).length,
    0,
  );
  assert.equal(next.venues[0].calendars.length, 1);
  assert.deepEqual(data.schedules, {});
  const reserved = applyInventoryAction(next, {
    type: "set-slot-state",
    venueId: venue.id,
    courtId: venue.courts[0].id,
    date: "2026-12-08",
    time: "08:00",
    state: "reserved",
    source: "phone",
    customer: { firstName: "نام", lastName: "خانوادگی", phone: "۰۹۱۲۱۲۳۴۵۶۷" },
  });
  const snapshot = JSON.stringify(reserved);
  assert.throws(
    () =>
      applyInventoryAction(reserved, {
        type: "create-calendar",
        venueId: venue.id,
        calendar: {
          ...calendar,
          id: "calendar-conflicting",
          from: "2026-12-07",
        },
      }),
    /تداخل/,
  );
  assert.equal(JSON.stringify(reserved), snapshot);
  assert.throws(
    () =>
      applyInventoryAction(data, {
        type: "create-calendar",
        venueId: venue.id,
        calendar: { ...calendar, courtIds: ["another-club-court"] },
      }),
    /تقویم/,
  );
  assert.throws(() => calendarDates("2026-02-31", "2026-03-01"), /بازه/);
  assert.throws(() => calendarDates("2026-12-01", "2027-03-01"), /بازه/);
});
test("settings persist location, theme and booking policy without accepting identity changes", () => {
  const settings = {
    type: "club-settings",
    venueId: venue.id,
    name: "نام جدید",
    district: "تهران، محدوده کاشانک، ابرار",
    coordinate: [35.813446, 51.484852],
    sports: ["tennis", "padel"],
    amenities: ["دوش"],
    appearance: { mode: "dark", color: "green" },
    bookingWindowDays: 30,
    contactPhone: "02112345678",
    cancellationPolicy: "لغو با هماهنگی مجموعه",
  };
  const result = applyInventoryAction(data, {
    ...settings,
    id: "injected",
    torobStatus: "connected",
  }).venues[0];
  assert.equal(result.id, venue.id);
  assert.equal(result.torobStatus, venue.torobStatus);
  assert.deepEqual(result.regions, ["north", "east"]);
  assert.deepEqual(result.coordinate, settings.coordinate);
  assert.deepEqual(result.appearance, { mode: "dark", color: "green" });
  assert.equal(result.bookingWindowDays, 30);
  assert.throws(
    () => applyInventoryAction(data, { ...settings, coordinate: [0, 0] }),
    /اطلاعات/,
  );
  assert.throws(
    () => applyInventoryAction(data, { ...settings, sports: [] }),
    /اطلاعات/,
  );
  assert.throws(
    () => applyInventoryAction(data, { ...settings, bookingWindowDays: 999 }),
    /اطلاعات/,
  );
  assert.throws(
    () =>
      applyInventoryAction(data, {
        ...settings,
        appearance: { mode: "dark", color: "unknown" },
      }),
    /اطلاعات/,
  );
});
test("advance-booking policy has exact inclusive bounds and does not erase manager inventory", () => {
  assert.equal(bookingDateAllowed("2026-12-15", 14, "2026-12-01"), true);
  assert.equal(bookingDateAllowed("2026-12-16", 14, "2026-12-01"), false);
  assert.equal(bookingDateAllowed("2026-11-30", 14, "2026-12-01"), false);
  const next = applyInventoryAction(data, {
    type: "create-calendar",
    venueId: venue.id,
    calendar,
  });
  assert.equal(
    managedSlots(
      next,
      next.venues[0],
      "2026-12-08",
      "tennis",
      venue.courts[0].id,
    ).length,
    1,
  );
  assert.deepEqual(
    publicManagedSlots(
      next,
      next.venues[0],
      "2099-12-08",
      "tennis",
      venue.courts[0].id,
    ),
    [],
  );
});
test("all six light/dark accent pairs keep normal button text above 4.5:1 contrast", () => {
  const luminance = (hex) => {
    const rgb = hex
      .match(/[0-9a-f]{2}/gi)
      .map((v) => parseInt(v, 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  };
  const ratio = (a, b) => {
    const x = luminance(a),
      y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  assert.equal(themeColors.length, 6);
  for (const c of themeColors) {
    assert.ok(ratio(c.light, c.lightText) >= 4.5, c.id + " light");
    assert.ok(ratio(c.dark, "#161c29") >= 4.5, c.id + " dark");
    assert.ok(ratio(c.lightHover, c.lightText) >= 4.5, c.id + " light hover");
    assert.ok(ratio(c.darkHover, "#161c29") >= 4.5, c.id + " dark hover");
  }
});

test("weekly prices are independent for each weekday and private customer data is stripped", async () => {
  const { scopedInventory } = await import("../src/lib/sport/mixin-model.ts");
  const c = {
    ...calendar,
    rows: [
      {
        ...calendar.rows[0],
        days: [2, 3],
        dayPrices: { 2: 500000, 3: 700000 },
      },
    ],
  };
  let next = applyInventoryAction(data, {
    type: "create-calendar",
    venueId: venue.id,
    calendar: c,
  });
  assert.equal(
    managedSlots(
      next,
      next.venues[0],
      "2026-12-02",
      "tennis",
      venue.courts[0].id,
    )[0].price,
    700000,
  );
  next = applyInventoryAction(next, {
    type: "set-slot-state",
    venueId: venue.id,
    courtId: venue.courts[0].id,
    date: "2026-12-02",
    time: "08:00",
    state: "reserved",
    source: "onsite",
    customer: { firstName: "علی", lastName: "تستی", phone: "۰۹۱۲۱۲۳۴۵۶۷" },
  });
  const key = Object.keys(next.schedules).find((k) => k.includes("2026-12-02"));
  assert.equal(next.schedules[key][0].customer.phone, "09121234567");
  assert.equal(
    scopedInventory({ data: next, revision: 0 }, venue.id).data.schedules[
      key
    ][0].customer,
    undefined,
  );
  assert.equal(
    scopedInventory({ data: next, revision: 0 }, venue.id, false, true).data
      .schedules[key][0].customer.firstName,
    "علی",
  );
  assert.throws(
    () =>
      applyInventoryAction(data, {
        type: "services",
        venueId: venue.id,
        services: [
          { id: "x", name: "خدمت آزاد", unit: "each", price: 1, enabled: true },
        ],
      }),
    /خدمات/,
  );
});

test("editing a calendar updates only its future generated availability and preserves reservations and overrides", () => {
  const c = {
    ...calendar,
    from: "2030-01-01",
    to: "2030-01-07",
    rows: [
      {
        start: "08:00",
        end: "09:00",
        price: 500000,
        days: [0, 1, 2, 3, 4, 5, 6],
      },
    ],
  };
  let state = applyInventoryAction(data, {
    type: "create-calendar",
    venueId: venue.id,
    calendar: c,
  });
  const action = {
    type: "set-slot-state",
    venueId: venue.id,
    courtId: venue.courts[0].id,
    time: "08:00",
  };
  state = applyInventoryAction(state, {
    ...action,
    date: "2030-01-02",
    state: "reserved",
    source: "phone",
    customer: { firstName: "علی", lastName: "تستی", phone: "09121234567" },
  });
  state = applyInventoryAction(state, {
    ...action,
    date: "2030-01-03",
    state: "closed",
  });
  const edit = {
    type: "put-slot",
    venueId: venue.id,
    courtId: venue.courts[0].id,
    date: "2030-01-04",
    originalTime: "08:00",
    slot: {
      time: "08:00",
      duration: 90,
      price: 500000,
      state: "open",
      available: true,
    },
  };
  assert.throws(
    () =>
      applyInventoryAction(state, {
        ...edit,
        slot: { ...edit.slot, price: 600000 },
      }),
    /برنامه هفتگی/,
  );
  state = applyInventoryAction(state, edit);
  const updated = applyInventoryAction(state, {
    type: "update-calendar",
    venueId: venue.id,
    calendar: {
      ...c,
      name: "ویرایش شده",
      to: "2030-01-10",
      rows: [{ ...c.rows[0], price: 700000 }],
    },
  });
  const slots = (d) =>
    managedSlots(updated, updated.venues[0], d, "tennis", venue.courts[0].id);
  assert.equal(updated.venues[0].calendars.length, 1);
  assert.equal(updated.venues[0].calendars[0].name, "ویرایش شده");
  assert.equal(slots("2030-01-01")[0].price, 700000);
  assert.equal(slots("2030-01-02")[0].state, "reserved");
  assert.equal(slots("2030-01-02")[0].price, 500000);
  assert.equal(slots("2030-01-02")[0].customer.firstName, "علی");
  assert.equal(slots("2030-01-03")[0].state, "closed");
  assert.equal(slots("2030-01-04")[0].price, 500000);
  assert.equal(slots("2030-01-04")[0].duration, 90);
  assert.equal(slots("2030-01-10")[0].price, 700000);
  const shifted = applyInventoryAction(updated, {
    type: "update-calendar",
    venueId: venue.id,
    calendar: {
      ...c,
      rows: [
        {
          start: "08:30",
          end: "09:30",
          price: 750000,
          days: [0, 1, 2, 3, 4, 5, 6],
        },
      ],
    },
  });
  assert.equal(
    managedSlots(
      shifted,
      shifted.venues[0],
      "2030-01-02",
      "tennis",
      venue.courts[0].id,
    ).length,
    1,
  );
  assert.equal(
    managedSlots(
      shifted,
      shifted.venues[0],
      "2030-01-02",
      "tennis",
      venue.courts[0].id,
    )[0].time,
    "08:00",
  );
  const snapshot = JSON.stringify(updated);
  assert.throws(
    () =>
      applyInventoryAction(updated, {
        type: "update-calendar",
        venueId: venue.id,
        calendar: {
          ...c,
          rows: [{ start: "10:00", end: "09:00", price: 1, days: [0] }],
        },
      }),
    /تقویم/,
  );
  assert.equal(JSON.stringify(updated), snapshot);
});

test("manual payment collection validates amount, protects cancellation and stays private", async () => {
  const { scopedInventory } = await import("../src/lib/sport/mixin-model.ts");
  const identity = {
    venueId: venue.id,
    courtId: venue.courts[0].id,
    date: "2026-12-01",
    time: "08:00",
  };
  let next = applyInventoryAction(data, {
    type: "create-calendar",
    venueId: venue.id,
    calendar,
  });
  const record = (received) => ({
    ...identity,
    type: "record-payment",
    received,
  });
  assert.throws(
    () => applyInventoryAction(next, record(100)),
    /تلفنی یا حضوری/,
  );
  next = applyInventoryAction(next, {
    ...identity,
    type: "set-slot-state",
    state: "reserved",
    source: "phone",
    customer: { firstName: "علی", lastName: "تستی", phone: "09121234567" },
  });
  for (const amount of [-1, 500001, 1.5, NaN, "1000"])
    assert.throws(
      () => applyInventoryAction(next, record(amount)),
      /مبلغ دریافتی/,
    );
  next = applyInventoryAction(next, record(150000));
  const key = `${venue.id}/2026-12-01/${identity.courtId}`;
  assert.equal(next.schedules[key][0].payment.received, 150000);
  assert.equal(
    scopedInventory({ data: next, revision: 1 }, venue.id).data.schedules[
      key
    ][0].payment,
    undefined,
  );
  assert.equal(
    scopedInventory({ data: next, revision: 1 }, venue.id, false, true).data
      .schedules[key][0].payment.received,
    150000,
  );
  assert.throws(
    () =>
      applyInventoryAction(next, {
        ...identity,
        type: "set-slot-state",
        state: "open",
      }),
    /بازگشت وجه/,
  );
  next = applyInventoryAction(next, record(500000));
  assert.equal(next.schedules[key][0].payment.received, 500000);
  next = applyInventoryAction(next, record(0));
  next = applyInventoryAction(next, {
    ...identity,
    type: "set-slot-state",
    state: "open",
  });
  assert.equal(next.schedules[key][0].payment, undefined);
});

test("rolling programs move with today and follow the settings window without daily writes", async () => {
  const { todayTehran, rollingCalendarDates } =
    await import("../src/lib/sport/club-calendar.ts");
  const { shiftDate } = await import("../src/lib/sport/catalog.ts");
  const today = todayTehran(),
    courtId = venue.courts[0].id;
  const recurring = {
    ...calendar,
    rolling: true,
    from: "2000-01-01",
    to: "2000-01-02",
    rows: [
      {
        start: "08:00",
        end: "09:00",
        price: 500000,
        days: [0, 1, 2, 3, 4, 5, 6],
      },
    ],
  };
  const state = applyInventoryAction(
    { ...data, venues: [{ ...venue, bookingWindowDays: 90 }] },
    { type: "create-calendar", venueId: venue.id, calendar: recurring },
  );
  assert.equal(Object.keys(state.schedules).length, 0);
  assert.equal(rollingCalendarDates(90, today).length, 91);
  const last = shiftDate(today, 90),
    rolled = shiftDate(today, 100);
  assert.equal(
    managedSlots(state, state.venues[0], last, "tennis", courtId).length,
    1,
  );
  assert.equal(
    managedSlots(state, state.venues[0], rolled, "tennis", courtId).length,
    0,
  );
  assert.equal(
    managedSlots(
      state,
      state.venues[0],
      rolled,
      "tennis",
      courtId,
      shiftDate(today, 10),
    ).length,
    1,
  );
  const snapshot = JSON.stringify(state);
  const reduced = { ...state.venues[0], bookingWindowDays: 7 };
  assert.equal(managedSlots(state, reduced, last, "tennis", courtId).length, 0);
  assert.equal(JSON.stringify(state), snapshot);
});
test("rolling updates preserve bookings, closed sessions and overrides while future dates use new prices", async () => {
  const { todayTehran } = await import("../src/lib/sport/club-calendar.ts");
  const { shiftDate } = await import("../src/lib/sport/catalog.ts");
  const date = todayTehran(),
    courtId = venue.courts[0].id,
    identity = { venueId: venue.id, date, courtId };
  const rows = [
    {
      start: "08:00",
      end: "09:00",
      price: 500000,
      days: [0, 1, 2, 3, 4, 5, 6],
    },
    {
      start: "09:00",
      end: "10:00",
      price: 500000,
      days: [0, 1, 2, 3, 4, 5, 6],
    },
  ];
  let state = applyInventoryAction(
    { ...data, venues: [{ ...venue, bookingWindowDays: 90 }] },
    {
      type: "create-calendar",
      venueId: venue.id,
      calendar: { ...calendar, rolling: true, rows },
    },
  );
  state = applyInventoryAction(state, {
    ...identity,
    type: "set-slot-state",
    time: "08:00",
    state: "reserved",
    source: "phone",
    customer: { firstName: "علی", lastName: "تستی", phone: "09121234567" },
  });
  state = applyInventoryAction(state, {
    ...identity,
    type: "set-slot-state",
    time: "09:00",
    state: "closed",
  });
  const reference = managedSlots(
    state,
    state.venues[0],
    date,
    "tennis",
    courtId,
  )[0].orderNumber;
  state = applyInventoryAction(state, {
    type: "update-calendar",
    venueId: venue.id,
    calendar: {
      ...calendar,
      rolling: true,
      rows: rows.map((row) => ({ ...row, price: 700000 })),
    },
  });
  const stored = managedSlots(state, state.venues[0], date, "tennis", courtId);
  assert.deepEqual(
    stored.map((s) => [s.state, s.price]),
    [
      ["reserved", 500000],
      ["closed", 500000],
    ],
  );
  assert.equal(stored[0].orderNumber, reference);
  assert.equal(
    managedSlots(
      state,
      state.venues[0],
      shiftDate(date, 50),
      "tennis",
      courtId,
    )[0].price,
    700000,
  );
  const other = {
    ...calendar,
    id: "calendar-collision-test",
    rolling: true,
    rows,
  };
  const snapshot = JSON.stringify(state);
  assert.throws(
    () =>
      applyInventoryAction(state, {
        type: "create-calendar",
        venueId: venue.id,
        calendar: other,
      }),
    /تداخل/,
  );
  assert.equal(JSON.stringify(state), snapshot);
});
test("weekly validation catches overlapping days but permits different days and adjacent hours", async () => {
  const { validateWeeklyProgram } =
    await import("../src/lib/sport/club-calendar.ts");
  const row = { start: "08:00", end: "09:00", price: 100000, days: [1] };
  assert.doesNotThrow(() =>
    validateWeeklyProgram([row, { ...row, days: [2] }]),
  );
  assert.doesNotThrow(() =>
    validateWeeklyProgram([row, { ...row, start: "09:00", end: "10:00" }]),
  );
  assert.throws(
    () =>
      validateWeeklyProgram([row, { ...row, start: "08:30", end: "10:00" }]),
    /تداخل/,
  );
  assert.throws(
    () => validateWeeklyProgram([{ ...row, price: 0 }]),
    /قیمت معتبر/,
  );
});
test("legacy calendar upgrade preserves private bookings and avoids silently merging conflicting templates", async () => {
  const { enableRollingCalendars } =
    await import("../src/lib/sport/club-calendar.ts");
  const legacy = { ...data, venues: [{ ...venue, calendars: [calendar] }] };
  const upgraded = enableRollingCalendars(legacy);
  assert.equal(upgraded.venues[0].calendars[0].rolling, true);
  assert.equal(upgraded.schedules, legacy.schedules);
  assert.equal(enableRollingCalendars(upgraded), upgraded);
  const conflicting = {
    ...legacy,
    venues: [
      {
        ...venue,
        calendars: [calendar, { ...calendar, id: "calendar-conflict-test" }],
      },
    ],
  };
  assert.equal(enableRollingCalendars(conflicting), conflicting);
});

test("next weekly interval follows the previous duration, copies prices and supports the end of day", async () => {
  const { nextWeeklySlot, validateWeeklyProgram } =
    await import("../src/lib/sport/club-calendar.ts");
  const previous = {
    start: "20:00",
    end: "21:30",
    price: 0,
    days: [1, 3],
    dayPrices: { 1: 500000, 3: 600000 },
  };
  const next = nextWeeklySlot(previous);
  assert.equal(next.start, "21:30");
  assert.equal(next.end, "23:00");
  assert.deepEqual(next.dayPrices, previous.dayPrices);
  assert.notEqual(next.dayPrices, previous.dayPrices);
  const midnight = nextWeeklySlot({
    ...previous,
    start: "22:00",
    end: "23:00",
  });
  assert.equal(midnight.start, "23:00");
  assert.equal(midnight.end, "24:00");
  assert.doesNotThrow(() => validateWeeklyProgram([midnight]));
  assert.equal(nextWeeklySlot(midnight).start, "00:00");
});
test("deleting a recurring calendar removes free capacity and keeps bookings, closed slots and overrides", async () => {
  const { todayTehran } = await import("../src/lib/sport/club-calendar.ts");
  const { shiftDate } = await import("../src/lib/sport/catalog.ts");
  const date = todayTehran(),
    courtId = venue.courts[0].id,
    identity = { venueId: venue.id, date, courtId };
  const rows = [8, 9, 10, 11].map((hour) => ({
    start: String(hour).padStart(2, "0") + ":00",
    end: String(hour + 1).padStart(2, "0") + ":00",
    price: 500000,
    days: [0, 1, 2, 3, 4, 5, 6],
  }));
  let state = applyInventoryAction(
    { ...data, venues: [{ ...venue, bookingWindowDays: 90 }] },
    {
      type: "create-calendar",
      venueId: venue.id,
      calendar: { ...calendar, rolling: true, rows },
    },
  );
  state = applyInventoryAction(state, {
    ...identity,
    type: "set-slot-state",
    time: "08:00",
    state: "reserved",
    source: "phone",
    customer: { firstName: "علی", lastName: "تستی", phone: "09121234567" },
  });
  state = applyInventoryAction(state, {
    ...identity,
    type: "set-slot-state",
    time: "09:00",
    state: "closed",
  });
  state = applyInventoryAction(state, {
    ...identity,
    type: "put-slot",
    originalTime: "10:00",
    slot: {
      time: "10:00",
      duration: 30,
      price: 500000,
      state: "open",
      available: true,
    },
  });
  const snapshot = JSON.stringify(state),
    deleted = applyInventoryAction(state, {
      type: "delete-calendar",
      venueId: venue.id,
      calendarId: calendar.id,
    });
  const slots = managedSlots(
    deleted,
    deleted.venues[0],
    date,
    "tennis",
    courtId,
  );
  assert.deepEqual(
    slots.map((s) => [s.time, s.state]),
    [
      ["08:00", "reserved"],
      ["09:00", "closed"],
      ["10:00", "open"],
    ],
  );
  assert.equal(slots[0].customer.firstName, "علی");
  assert.ok(slots[0].orderNumber);
  assert.equal(
    managedSlots(
      deleted,
      deleted.venues[0],
      shiftDate(date, 50),
      "tennis",
      courtId,
    ).length,
    0,
  );
  assert.equal(deleted.venues[0].calendars.length, 0);
  assert.equal(JSON.stringify(state), snapshot);
  assert.throws(
    () =>
      applyInventoryAction(deleted, {
        type: "delete-calendar",
        venueId: venue.id,
        calendarId: calendar.id,
      }),
    /پیدا نشد/,
  );
});

test("weekly overlap error identifies both conflicting clock ranges", async () => {
  const { validateWeeklyProgram } = await import("../src/lib/sport/club-calendar.ts");
  assert.throws(() => validateWeeklyProgram([
    { start:"08:00", end:"09:30", days:[0], price:100 },
    { start:"09:00", end:"10:00", days:[0], price:100 },
  ]), /بازه ساعت ۰۹:۰۰ تا ۱۰:۰۰ در یکشنبه با بازه ۰۸:۰۰ تا ۰۹:۳۰ تداخل دارد/);
});
test("service capacity persists and rejects invalid counts", () => {
  const service = { id:"stock-fixture", name:"اجاره راکت", unit:"each", price:100, enabled:false, capacity:4 };
  const action = { type:"services", venueId:venue.id, services:[service] };
  assert.equal(applyInventoryAction(data,action).venues[0].services[0].capacity,4);
  for (const capacity of [-1,1.5,10001]) {
    assert.throws(() => applyInventoryAction(data,{...action,services:[{...service,capacity}]}), /خدمات معتبر نیستند/);
  }
});

test("first approved Torob connection grants a single 30-day extension even after reconnecting", async () => {
  const { trialPeriod } = await import("../src/lib/sport/mixin-model.ts");
  const pending = {...data, venues:[{...venue, published:true, torobStatus:"requested"}]};
  const action = {type:"site-status",venueId:venue.id,torobStatus:"connected"};
  const connected = applyInventoryAction(pending,action);
  const grant = connected.venues[0].connectionTrialGrantedAt;
  assert.ok(grant);
  const off = applyInventoryAction(connected,{...action,torobStatus:"off"});
  const requested = applyInventoryAction(off,{...action,torobStatus:"requested"});
  const reconnected = applyInventoryAction(requested,action);
  assert.equal(reconnected.venues[0].connectionTrialGrantedAt,grant);
  const start = Date.parse(grant), day=86400000;
  const account={createdAt:new Date(start).toISOString(),trialEndsAt:new Date(start+7*day).toISOString()};
  const trial=trialPeriod(account,connected.venues[0],start);
  assert.equal(trial.remaining,37);
  assert.equal(trial.totalDays,37);
  const expired = trialPeriod({...account,trialEndsAt:new Date(start-day).toISOString()},connected.venues[0],start+2*day);
  assert.equal(expired.remaining,28);
  assert.equal(expired.totalDays,30);
  assert.equal(trialPeriod(account,{...venue,torobStatus:"requested"},start).remaining,7);
});

test("deleting an unused court cleans its calendar and capacity without changing other courts", () => {
 const first=venue.courts[0], second={...first,id:"court-delete-fixture",name:"زمین دوم"};
 const fixture={...data,venues:[{...venue,courts:[first,second],calendars:[{...calendar,courtIds:[first.id,second.id]}],services:[{id:"service-test",name:"اجاره راکت",unit:"each",enabled:true,price:100,courtIds:[second.id]}]}],schedules:{[venue.id+"/2026-12-01/"+second.id]:[{time:"08:00",duration:60,state:"open",price:100,available:true}],[venue.id+"/2026-12-01/"+first.id]:[{time:"08:00",duration:60,state:"reserved",price:100,available:false,orderNumber:"MX00000001"}]}};
 const next=applyInventoryAction(fixture,{type:"delete-court",venueId:venue.id,courtId:second.id});
 assert.deepEqual(next.venues[0].courts.map(c=>c.id),[first.id]);
 assert.deepEqual(next.venues[0].calendars[0].courtIds,[first.id]);
 assert.equal(next.venues[0].services[0].enabled,false);
 assert.equal(Object.keys(next.schedules).length,1);
 assert.equal(next.schedules[venue.id+"/2026-12-01/"+first.id][0].orderNumber,"MX00000001");
 assert.throws(()=>applyInventoryAction(fixture,{type:"delete-court",venueId:venue.id,courtId:first.id}),/سفارش ثبت شده/);
 const archived={...data,archivedOrders:[{venueId:venue.id,date:"2026-12-01",courtId:first.id,state:"open",time:"08:00",duration:60,price:100,orderNumber:"MX00000001"}]};
 assert.throws(()=>applyInventoryAction(archived,{type:"delete-court",venueId:venue.id,courtId:first.id}),/سفارش ثبت شده/);
});

test("court availability is reversible, hides public slots and preserves programs and orders", async()=>{
 const { scopedInventory }=await import("../src/lib/sport/mixin-model.ts");
 const court=venue.courts[0];
 const fixture={...data,venues:[{...venue,published:true,torobStatus:"connected",calendars:[calendar]}],schedules:{[venue.id+"/2026-12-08/"+court.id]:[{time:"08:00",duration:90,price:500000,state:"open",available:true}]}};
 const off=applyInventoryAction(fixture,{type:"set-court-active",venueId:venue.id,courtId:court.id,active:false});
 assert.deepEqual(off.schedules,fixture.schedules);
 assert.deepEqual(off.venues[0].calendars,fixture.venues[0].calendars);
 assert.equal(scopedInventory({data:off,revision:1}).data.venues[0].courts.some(c=>c.id===court.id),false);
 assert.equal(scopedInventory({data:off,revision:1},venue.id,false,true).data.venues[0].courts.some(c=>c.id===court.id),true);
 assert.deepEqual(publicManagedSlots(off,off.venues[0],"2026-12-08",court.sport,court.id),[]);
 const publicVenue = scopedInventory({data:off,revision:1}).data.venues[0];
 assert.deepEqual(publicManagedSlots(off,publicVenue,"2026-12-08",court.sport,court.id),[]);
 assert.throws(()=>applyInventoryAction(off,{type:"set-slot-state",venueId:venue.id,courtId:court.id,date:"2026-12-08",time:"08:00",state:"reserved",source:"onsite"}),/غیرفعال/);
 const on=applyInventoryAction(off,{type:"set-court-active",venueId:venue.id,courtId:court.id,active:true});
 assert.equal(on.venues[0].courts[0].active,true);
 assert.deepEqual(on.schedules,fixture.schedules);
});

test("zero equipment stock is valid and hidden publicly while ball collector ignores numeric capacity", async()=>{
 const { scopedInventory,serviceAvailable }=await import("../src/lib/sport/mixin-model.ts");
 const services=[{id:"racket-stock",name:"اجاره راکت",unit:"each",price:100,enabled:true,capacity:0},{id:"basket-stock",name:"سبد توپ",unit:"session",price:100,enabled:true,capacity:0},{id:"collector",name:"توپ جمع کن",unit:"session",price:100,enabled:true,capacity:0}];
 const fixture={...data,venues:[{...venue,amenities:services.map(s=>s.name),published:true,torobStatus:"connected"}]};
 const saved=applyInventoryAction(fixture,{type:"services",venueId:venue.id,services});
 assert.equal(saved.venues[0].services[2].capacity,undefined);
 assert.deepEqual(saved.venues[0].extras,["توپ جمع کن"]);
 assert.deepEqual(scopedInventory({data:saved,revision:1}).data.venues[0].services.map(s=>s.name),["توپ جمع کن"]);
 assert.equal(serviceAvailable({...services[2],enabled:false}),false);
 assert.equal(serviceAvailable(services[2]),true);
 assert.equal(saved.venues[0].services[0].capacity,0);
 assert.equal(scopedInventory({data:saved,revision:1}).data.venues[0].amenities.includes("اجاره راکت"),false);
});
