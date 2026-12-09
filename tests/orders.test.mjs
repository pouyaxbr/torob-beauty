import { test } from "node:test";
import assert from "node:assert/strict";
import { applyInventoryAction } from "../src/lib/booking/inventory-actions.ts";
import { initialInventory } from "../src/lib/booking/demo-inventory.ts";
import {
  orderTotal,
  paymentStatus,
  filterOrders,
  emptyOrderFilters,
  venueOrders,
} from "../src/lib/booking/orders.ts";
import { scopedInventory } from "../src/lib/booking/mixin-model.ts";
const base = initialInventory.venues.find((v) => v.id === "sarv");
const venue = {
  ...base,
  siteSlug: "orders-fixture",
  services: [
    {
      id: "racket",
      name: "اجاره راکت",
      unit: "each",
      price: 100000,
      enabled: true,
      courtIds: [base.courts[0].id],
    },
    {
      id: "balls",
      name: "سبد توپ",
      unit: "session",
      price: 50000,
      enabled: true,
    },
  ],
};
const identity = {
  venueId: venue.id,
  date: "2026-12-03",
  courtId: venue.courts[0].id,
  time: "08:00",
};
const key = `${identity.venueId}/${identity.date}/${identity.courtId}`;
const data = {
  ...initialInventory,
  venues: [venue],
  schedules: {
    [key]: [
      {
        time: "08:00",
        duration: 60,
        price: 500000,
        state: "open",
        available: true,
        courtId: identity.courtId,
        courtName: "زمین اول",
      },
    ],
  },
};
const action = {
  ...identity,
  type: "set-slot-state",
  state: "reserved",
  source: "phone",
  customer: { firstName: "علی", lastName: "تستی", phone: "09121234567" },
  extras: [
    { id: "racket", quantity: 2 },
    { id: "balls", quantity: 1 },
  ],
};
test("manual extras are validated and snapshotted, total and payment include them", () => {
  const next = applyInventoryAction(data, action),
    slot = next.schedules[key][0];
  assert.equal(orderTotal(slot), 750000);
  assert.ok(Number.isFinite(Date.parse(slot.createdAt)));
  assert.deepEqual(
    slot.extras.map((x) => [x.name, x.price, x.quantity]),
    [
      ["اجاره راکت", 100000, 2],
      ["سبد توپ", 50000, 1],
    ],
  );
  const paid = applyInventoryAction(next, {
    ...identity,
    type: "record-payment",
    received: 750000,
  });
  assert.equal(paymentStatus(paid.schedules[key][0]), "paid");
  const changed = { ...paid, venues: [{ ...venue, services: [] }] };
  assert.equal(orderTotal(changed.schedules[key][0]), 750000);
  const publicSlot = scopedInventory({ data: paid, revision: 1 }, venue.id).data
    .schedules[key][0];
  assert.equal(publicSlot.extras, undefined);
  assert.equal(publicSlot.createdAt, undefined);
  assert.equal(publicSlot.payment, undefined);
  for (const extras of [
    [{ id: "balls", quantity: 2 }],
    [{ id: "racket", quantity: 11 }],
    [{ id: "racket", quantity: 0 }],
    [{ id: "missing", quantity: 1 }],
    [
      { id: "racket", quantity: 1 },
      { id: "racket", quantity: 1 },
    ],
  ])
    assert.throws(() => applyInventoryAction(data, { ...action, extras }));
  assert.throws(() =>
    applyInventoryAction(
      {
        ...data,
        venues: [
          {
            ...venue,
            services: venue.services.map((s) => ({ ...s, enabled: false })),
          },
        ],
      },
      action,
    ),
  );
  assert.equal(data.schedules[key][0].state, "open");
});
test("orders filters combine dimensions, alternatives and normalized customer search", () => {
  const next = applyInventoryAction(data, action);
  const rows = venueOrders(next, venue.id);
  assert.equal(
    filterOrders(
      rows,
      {
        ...emptyOrderFilters,
        sources: ["onsite", "phone"],
        courts: [identity.courtId],
        payments: ["unknown"],
        from: "2026-12-03",
        to: "2026-12-03",
        extras: ["اجاره راکت"],
        amount: [700000, 800000],
      },
      "۰۹۱۲",
    ).length,
    1,
  );
  assert.equal(
    filterOrders(rows, { ...emptyOrderFilters, payments: ["paid"] }).length,
    0,
  );
  assert.equal(
    filterOrders(rows, { ...emptyOrderFilters, amount: [0, 500000] }).length,
    0,
  );
  assert.equal(
    filterOrders(rows, { ...emptyOrderFilters, from: "2026-12-04" }).length,
    0,
  );
  assert.equal(filterOrders(rows, emptyOrderFilters, "علی").length, 1);
  assert.equal(
    filterOrders(rows, { ...emptyOrderFilters, extras: ["توپ جمع کن"] }).length,
    0,
  );
  assert.equal(
    filterOrders(rows, {
      ...emptyOrderFilters,
      extras: ["اجاره راکت", "توپ جمع کن"],
    }).length,
    1,
  );
});

test("order numbers are sequential, immutable on payment and never reused after cancellation", async () => {
  const { backfillOrderNumbers, formatOrderNumber } =
    await import("../src/lib/booking/orders.ts");
  let next = applyInventoryAction(data, action);
  assert.equal(next.schedules[key][0].orderNumber, "MX00000001");
  const paid = applyInventoryAction(next, {
    ...identity,
    type: "record-payment",
    received: 100000,
  });
  assert.equal(paid.schedules[key][0].orderNumber, "MX00000001");
  next = applyInventoryAction(next, {
    ...identity,
    type: "set-slot-state",
    state: "open",
  });
  assert.equal(next.orderSequence, 1);
  next = applyInventoryAction(next, action);
  assert.equal(next.schedules[key][0].orderNumber, "MX00000002");
  assert.equal(
    filterOrders(venueOrders(next, venue.id), emptyOrderFilters, "mx۰۰۰۰۰۰۰۲")
      .length,
    1,
  );
  const publicData = scopedInventory(
    { data: next, revision: 1 },
    venue.id,
  ).data;
  assert.equal(publicData.orderSequence, undefined);
  assert.equal(publicData.schedules[key][0].orderNumber, undefined);
  assert.equal(
    scopedInventory({ data: next, revision: 1 }, venue.id, false, true).data
      .schedules[key][0].orderNumber,
    "MX00000002",
  );
  const old = {
    ...next,
    orderSequence: 7,
    schedules: {
      [key]: [
        { ...next.schedules[key][0], orderNumber: undefined },
        { ...next.schedules[key][0], time: "09:00", orderNumber: "MX00000009" },
      ],
    },
  };
  const migrated = backfillOrderNumbers(old);
  assert.equal(migrated.schedules[key][0].orderNumber, "MX00000010");
  assert.equal(migrated.schedules[key][1].orderNumber, "MX00000009");
  assert.equal(migrated.orderSequence, 10);
  assert.equal(backfillOrderNumbers(migrated), migrated);
  assert.equal(old.schedules[key][0].orderNumber, undefined);
  assert.equal(formatOrderNumber(100000000), "MX100000000");
});

test("reservation edits move capacity atomically and preserve order identity and service prices", () => {
  const booked = structuredClone(applyInventoryAction(data, action));
  const original = booked.schedules[key][0];
  const nextDate = "2026-12-04",
    nextKey = `${venue.id}/${nextDate}/${identity.courtId}`;
  booked.schedules[nextKey] = [
    { ...data.schedules[key][0], time: "10:00", price: 600000 },
  ];
  booked.venues[0].services[0].price = 999000;
  const edited = applyInventoryAction(booked, {
    ...identity,
    type: "edit-reservation",
    target: { date: nextDate, courtId: identity.courtId, time: "10:00" },
    customer: { ...action.customer, firstName: "رضا" },
    extras: [{ id: "racket", quantity: 1 }],
    received: 200000,
  });
  assert.equal(edited.schedules[key][0].state, "open");
  assert.equal(edited.schedules[key][0].orderNumber, undefined);
  const moved = edited.schedules[nextKey][0];
  assert.equal(moved.state, "reserved");
  assert.equal(moved.orderNumber, original.orderNumber);
  assert.equal(moved.createdAt, original.createdAt);
  assert.equal(moved.source, "phone");
  assert.equal(moved.customer.firstName, "رضا");
  assert.equal(moved.extras[0].price, 100000);
  assert.equal(orderTotal(moved), 700000);
  assert.equal(moved.payment.received, 200000);
  assert.equal(edited.orderSequence, booked.orderSequence);
});
test("reservation editing rejects occupied capacity, invalid extras and overpayment without mutation", () => {
  const booked = applyInventoryAction(data, action);
  const edit = {
    ...identity,
    type: "edit-reservation",
    target: { date: identity.date, courtId: identity.courtId, time: "08:00" },
    customer: action.customer,
    extras: action.extras,
    received: null,
  };
  const snapshot = JSON.stringify(booked);
  assert.throws(
    () => applyInventoryAction(booked, { ...edit, received: 9999999 }),
    /دریافتی/,
  );
  assert.throws(
    () =>
      applyInventoryAction(booked, {
        ...edit,
        extras: [{ id: "racket", quantity: 11 }],
      }),
    /تعداد/,
  );
  booked.schedules[key].push({
    ...data.schedules[key][0],
    time: "10:00",
    state: "closed",
    available: false,
  });
  assert.throws(
    () =>
      applyInventoryAction(booked, {
        ...edit,
        target: { ...edit.target, time: "10:00" },
      }),
    /آزاد نیست/,
  );
  booked.schedules[key].pop();
  assert.equal(JSON.stringify(booked), snapshot);
});
test("same-day reservation transfer keeps all other slots and preserves collected money", () => {
  let booked = applyInventoryAction(data, action);
  booked = applyInventoryAction(booked, {
    ...identity,
    type: "record-payment",
    received: 300000,
  });
  booked.schedules[key].push({ ...data.schedules[key][0], time: "10:00" });
  const edit = {
    ...identity,
    type: "edit-reservation",
    target: { date: identity.date, courtId: identity.courtId, time: "10:00" },
    customer: action.customer,
    extras: action.extras,
    received: 300000,
  };
  assert.throws(
    () => applyInventoryAction(booked, { ...edit, received: null }),
    /نامشخص/,
  );
  const result = applyInventoryAction(booked, edit);
  assert.deepEqual(
    result.schedules[key].map((s) => s.state),
    ["open", "reserved"],
  );
  assert.equal(result.schedules[key][1].payment.received, 300000);
});
test("online edits cannot rewrite payment or change the amount outside gateway settlement", () => {
  const booked = applyInventoryAction(data, action);
  booked.schedules[key][0].source = "online";
  booked.schedules[key][0].payment = {
    received: 750000,
    updatedAt: new Date().toISOString(),
  };
  const edit = {
    ...identity,
    type: "edit-reservation",
    target: { date: identity.date, courtId: identity.courtId, time: "08:00" },
    customer: { ...action.customer, firstName: "رضا" },
    extras: action.extras,
    received: 750000,
  };
  assert.throws(
    () => applyInventoryAction(booked, { ...edit, received: 0 }),
    /درگاه/,
  );
  assert.throws(
    () => applyInventoryAction(booked, { ...edit, extras: [] }),
    /درگاه/,
  );
  const result = applyInventoryAction(booked, edit);
  assert.equal(result.schedules[key][0].customer.firstName, "رضا");
  assert.equal(result.schedules[key][0].payment.received, 750000);
});

test("order notes and status persist privately without changing capacity or payment", () => {
  let booked = applyInventoryAction(data, action);
  const orderNumber = booked.schedules[key][0].orderNumber;
  booked = applyInventoryAction(booked, {
    ...identity,
    type: "update-order",
    orderNumber,
    internalNote: "  مشتری تماس گرفت  ",
    orderStatus: "reserved",
  });
  assert.equal(booked.schedules[key][0].internalNote, "مشتری تماس گرفت");
  assert.equal(booked.schedules[key][0].orderStatus, "reserved");
  assert.equal(booked.schedules[key][0].state, "reserved");
  assert.throws(
    () =>
      applyInventoryAction(booked, {
        ...identity,
        type: "update-order",
        orderNumber,
        internalNote: "x".repeat(3001),
      }),
    /۳۰۰۰/,
  );
  assert.throws(
    () =>
      applyInventoryAction(booked, {
        ...identity,
        type: "update-order",
        orderNumber: "MX99999999",
        internalNote: "wrong",
      }),
    /پیدا نشد/,
  );
  const publicView = scopedInventory(
    { data: booked, revision: 1 },
    venue.id,
  ).data;
  assert.equal(publicView.schedules[key][0].internalNote, undefined);
  assert.equal(publicView.schedules[key][0].orderStatus, undefined);
});
test("cancelled orders keep history and notes while capacity can be booked again", () => {
  let booked = applyInventoryAction(data, action);
  const orderNumber = booked.schedules[key][0].orderNumber;
  booked = applyInventoryAction(booked, {
    ...identity,
    type: "update-order",
    orderNumber,
    internalNote: "یادداشت قبلی",
  });
  const cancelled = applyInventoryAction(booked, {
    ...identity,
    type: "update-order",
    orderNumber,
    orderStatus: "cancelled",
  });
  assert.equal(cancelled.schedules[key][0].state, "open");
  assert.equal(cancelled.schedules[key][0].internalNote, undefined);
  assert.equal(venueOrders(cancelled, venue.id)[0].orderStatus, "cancelled");
  assert.equal(venueOrders(cancelled, venue.id)[0].orderNumber, orderNumber);
  const rebooked = applyInventoryAction(cancelled, action);
  assert.equal(venueOrders(rebooked, venue.id).length, 2);
  assert.notEqual(rebooked.schedules[key][0].orderNumber, orderNumber);
  const noted = applyInventoryAction(rebooked, {
    ...identity,
    type: "update-order",
    orderNumber,
    internalNote: "پیگیری لغو",
  });
  assert.equal(noted.archivedOrders[0].internalNote, "پیگیری لغو");
  assert.equal(noted.schedules[key][0].internalNote, undefined);
  assert.equal(
    scopedInventory({ data: noted, revision: 1 }, venue.id).data.archivedOrders,
    undefined,
  );
  assert.equal(
    scopedInventory({ data: noted, revision: 1 }, venue.id, false, true).data
      .archivedOrders.length,
    1,
  );
  assert.equal(
    scopedInventory({ data: noted, revision: 1 }, "other", false, true).data
      .archivedOrders.length,
    0,
  );
  assert.throws(
    () =>
      applyInventoryAction(noted, {
        ...identity,
        type: "update-order",
        orderNumber,
        orderStatus: "reserved",
      }),
    /لغوشده/,
  );
});
test("order controls cannot manually settle online payment or bypass the refund guard", () => {
  let booked = applyInventoryAction(data, action);
  const orderNumber = booked.schedules[key][0].orderNumber;
  booked = applyInventoryAction(booked, {
    ...identity,
    type: "update-order",
    orderNumber,
    received: 100000,
  });
  assert.throws(
    () =>
      applyInventoryAction(booked, {
        ...identity,
        type: "update-order",
        orderNumber,
        orderStatus: "cancelled",
      }),
    /بازگشت وجه/,
  );
  booked.schedules[key][0] = {
    ...booked.schedules[key][0],
    source: "online",
    payment: {
      received: 750000,
      updatedAt: new Date().toISOString(),
      gateway: { provider: "fixture", reference: "sample" },
    },
  };
  assert.throws(
    () =>
      applyInventoryAction(booked, {
        ...identity,
        type: "update-order",
        orderNumber,
        received: 0,
      }),
    /رزرو دستی/,
  );
  const noted = applyInventoryAction(booked, {
    ...identity,
    type: "update-order",
    orderNumber,
    internalNote: "پیگیری پرداخت",
  });
  assert.equal(noted.schedules[key][0].payment.gateway.reference, "sample");
  assert.equal(
    scopedInventory({ data: noted, revision: 1 }, venue.id).data.schedules[
      key
    ][0].payment,
    undefined,
  );
});
