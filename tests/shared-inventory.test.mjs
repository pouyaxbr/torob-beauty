import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { createInventoryStore } from "../src/lib/server/inventory-store.ts";
import { applyInventoryAction } from "../src/lib/booking/inventory-actions.ts";
import {
  initialInventory,
  managedSlots,
} from "../src/lib/booking/demo-inventory.ts";
const venue = initialInventory.venues.find((v) => v.id === "sarv");
const court = venue.courts[0];
const date = "2026-12-01";
const slot = managedSlots(
  initialInventory,
  venue,
  date,
  court.sport,
  court.id,
).find((s) => s.state === "open");
const reserve = {
  type: "set-slot-state",
  venueId: venue.id,
  courtId: court.id,
  date,
  time: slot.time,
  state: "reserved",
  source: "phone",
};
test("shared PostgreSQL inventory allows one concurrent booking, replays a retry and persists after restart", async () => {
  const dir = await mkdtemp(join(tmpdir(), "torob-inventory-"));
  let db = new PGlite(dir);
  try {
    let store = await createInventoryStore(db,()=>Date.parse(date+"T00:00:00+03:30"));
    const request = randomUUID();
    const results = await Promise.allSettled(
      Array.from({ length: 8 }, (_, i) =>
        store.mutate(reserve, 0, i === 0 ? request : randomUUID()),
      ),
    );
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(
      results.filter((r) => r.status === "rejected" && r.reason.status === 409)
        .length,
      7,
    );
    const replay = await store.mutate(reserve, 0, request);
    assert.equal(replay.revision, 1);
    assert.equal(replay.data.orderSequence, 1);
    assert.equal(
      Object.values(replay.data.schedules)
        .flat()
        .find((s) => s.time === slot.time && s.source === "phone").orderNumber,
      "MX00000001",
    );
    await assert.rejects(
      () => store.mutate({ ...reserve, state: "closed" }, 0, request),
      (e) => e.status === 409,
    );
    await assert.rejects(
      () => store.mutate(reserve, 1, randomUUID()),
      /قبلا تغییر/,
    );
    await db.close();
    db = new PGlite(dir);
    store = await createInventoryStore(db,()=>Date.parse(date+"T00:00:00+03:30"));
    const saved = await store.read();
    assert.equal(saved.revision, 1);
    assert.equal(saved.data.orderSequence, 1);
    assert.equal(
      Object.values(saved.data.schedules)
        .flat()
        .find((s) => s.time === slot.time && s.source === "phone").orderNumber,
      "MX00000001",
    );
    assert.equal(
      managedSlots(saved.data, venue, date, court.sport, court.id).find(
        (s) => s.time === slot.time,
      ).state,
      "reserved",
    );
  } finally {
    await db.close();
    await rm(dir, { recursive: true, force: true });
  }
});
test("server validates identities, overlapping slots and protected venue fields", () => {
  assert.throws(
    () =>
      applyInventoryAction(initialInventory, { ...reserve, venueId: "aftab" }),
    /زمین پیدا/,
  );
  assert.throws(
    () =>
      applyInventoryAction(initialInventory, {
        ...reserve,
        date: "2026-02-31",
      }),
    /تاریخ/,
  );
  assert.throws(
    () =>
      applyInventoryAction(initialInventory, {
        ...reserve,
        type: "put-slot",
        slot: { ...slot, time: slot.time, price: -1 },
      }),
    /قیمت/,
  );
  assert.throws(
    () =>
      applyInventoryAction(initialInventory, {
        ...reserve,
        type: "put-slot",
        slot: { ...slot, time: slot.time },
      }),
    /تداخل/,
  );
  const altered = applyInventoryAction(initialInventory, {
    type: "update-venue",
    venue: {
      ...venue,
      name: "نام تازه",
      rating: 5,
      coordinate: [0, 0],
      connection: "external",
    },
  });
  assert.equal(altered.venues[0].name, "نام تازه");
  assert.equal(altered.venues[0].rating, venue.rating);
  assert.deepEqual(altered.venues[0].coordinate, venue.coordinate);
  assert.equal(altered.venues[0].connection, "mixin");
});
