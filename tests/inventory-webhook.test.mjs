import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { createHmac, randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { createInventoryReceiver } from "../src/lib/server/inventory-webhook.ts";
import { createInventoryService } from "../src/lib/server/inventory-service.ts";
import { initialInventory } from "../src/lib/booking/demo-inventory.ts";
import { beautyResourceId, beautySlots } from "../src/lib/beauty/appointments.ts";
import { rollingCalendarDates } from "../src/lib/booking/calendar.ts";

const secret = "local-webhook-test-secret-32-characters";
const key = "local-inventory-test-key-32-characters";

async function serve(t, handle) {
  const server = createServer(async (req, res) => {
    try {
      const request = new Request("http://127.0.0.1" + req.url, {
        method: req.method,
        headers: req.headers,
        ...(req.method !== "GET" ? { body: req, duplex: "half" } : {}),
      });
      const response = await handle(request);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      res.writeHead(500);
      res.end(error.message);
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise(resolve => server.close(resolve)));
  return "http://127.0.0.1:" + server.address().port;
}

test("Mixin and Torob converge across isolated stores through signed HTTP delivery", async t => {
  const mixin = new PGlite(), torob = new PGlite();
  t.after(async () => { await mixin.close(); await torob.close(); });
  const receiver = await createInventoryReceiver(torob, secret);
  let outage = false;
  const deliveries = [];
  const target = await serve(t, async request => {
    if (outage) return new Response(null, { status: 503 });
    deliveries.push({ body: await request.clone().text(), headers: new Headers([...request.headers].filter(([name]) => name.startsWith("x-webhook-"))) });
    return receiver.receive(request);
  });
  const service = await createInventoryService(mixin, key, { url: target, secret });
  const source = await serve(t, service);
  const api = (path, method, body, session) => fetch(source + path, {
    method,
    headers: {
      authorization: "Bearer " + key,
      "content-type": "application/json",
      ...(session && { "x-mixin-session": session }),
    },
    ...(body && { body: JSON.stringify(body) }),
  });
  const result = async response => {
    const data = await response.json();
    assert.equal(response.status, 200, JSON.stringify(data));
    return data;
  };
  const drain = async () => (await result(await api("/inventory-webhook-deliver", "POST"))).delivery;
  assert.equal(await drain(), "delivered");
  assert.deepEqual((await receiver.read()).data.venues, []);

  const original = initialInventory.venues.find(venue => venue.connection === "mixin");
  const dates = rollingCalendarDates(14), date = dates[1], staffId = "staff-" + randomUUID();
  const venue = { ...original, published: true, torobStatus: "connected", siteSlug: "webhook-salon" };
  const owner = await result(await api("/register", "POST", {
    email: "webhook-owner@example.test", name: "مدیر تست", password: "example-test-password-2026",
  }));
  await mixin.query("update mixin_accounts set venue_id=$1 where id=$2", [venue.id, owner.account.id]);
  await mixin.query("update sport_demo_inventory set data=$1::jsonb where id=1", [
    JSON.stringify({ version: 1, venues: [venue], schedules: {} }),
  ]);
  const setup = {
    audience: "women", serviceIds: ["haircut", "color"], disabledServiceIds: [],
    staff: [{ id: staffId, name: "نگار احمدی", active: true }],
    calendars: [{
      id: "calendar-" + randomUUID(), name: "تقویم", from: dates[0], to: dates.at(-1), rolling: true,
      staffIds: [staffId], serviceIds: ["haircut", "color"],
      rows: ["10:00", "11:00"].map((start, index) => ({
        start, end: index ? "12:00" : "11:00", price: 600000, days: [0, 1, 2, 3, 4, 5, 6],
      })),
    }],
  };
  const mutate = async action => {
    const before = await result(await api("/owner-inventory", "GET", undefined, owner.token));
    return api("/owner-inventory", "PATCH", { action: { venueId: venue.id, ...action },
      requestId: randomUUID(), revision: before.revision }, owner.token);
  };
  await result(await mutate({ type: "beauty-setup", setup }));
  assert.equal(await drain(), "delivered");
  const courtId = beautyResourceId(staffId, "haircut");
  const colorId = beautyResourceId(staffId, "color");
  const stateAt = async (id, time) => {
    const { data } = await receiver.read();
    return beautySlots(data, data.venues[0], date, id).find(slot => slot.time === time).state;
  };
  assert.equal(await stateAt(colorId, "10:00"), "open");

  outage = true;
  const customer = { firstName: "مشتری", lastName: "آزمایشی", phone: "09123456789" };
  await result(await mutate({ type: "set-slot-state", courtId, date, time: "10:00", state: "reserved", source: "phone", customer }));
  assert.equal(await drain(), "retry");
  assert.equal(await stateAt(colorId, "10:00"), "open");
  assert.equal((await mutate({ type: "set-slot-state", courtId: colorId, date, time: "10:00", state: "reserved", source: "phone", customer })).status, 400);
  assert.equal(await drain(), "idle");
  outage = false;
  await mixin.query("update beauty_inventory_outbox set next_attempt=now() where id=1");
  assert.equal(await drain(), "delivered");
  assert.equal(await stateAt(colorId, "10:00"), "closed");
  const bookedEvent = deliveries.at(-1);
  assert.doesNotMatch(bookedEvent.body, /09123456789|مشتری|bookingOrderNumber|visitorId|internalNote|payment/);

  await result(await mutate({
    type: "edit-reservation", date, time: "10:00", courtId,
    target: { date, time: "11:00", courtId }, customer, extras: [], received: null,
  }));
  assert.equal(await drain(), "delivered");
  assert.equal(await stateAt(colorId, "10:00"), "open");
  assert.equal(await stateAt(colorId, "11:00"), "closed");
  await result(await mutate({ type: "set-slot-state", date, time: "11:00", courtId, state: "open" }));
  assert.equal(await drain(), "delivered");
  assert.equal(await stateAt(colorId, "11:00"), "open");

  const latest = deliveries.at(-1);
  for (const replay of [latest, bookedEvent]) {
    assert.equal((await fetch(target, { method: "POST", ...replay })).status, 204);
    assert.equal(await stateAt(colorId, "11:00"), "open");
    assert.equal(await stateAt(colorId, "10:00"), "open");
  }
  assert.equal((await fetch(target, { method: "POST", headers: latest.headers, body: latest.body + " " })).status, 401);
  const timestamp = String(Math.floor(Date.now() / 1000) - 301);
  const staleHeaders = { "x-webhook-timestamp": timestamp,
    "x-webhook-signature": createHmac("sha256", secret).update(timestamp + "." + latest.body).digest("hex") };
  assert.equal((await fetch(target, { method: "POST", headers: staleHeaders, body: latest.body })).status, 401);
  assert.equal((await fetch(source + "/inventory-webhook-deliver", { method: "POST" })).status, 401);

  // The pending snapshot survives restarting the sending service.
  await result(await mutate({ type: "site-status", torobStatus: "off" }));
  const restarted = await createInventoryService(mixin, key, { url: target, secret });
  const restartResponse = await restarted(new Request(source + "/inventory-webhook-deliver", {
    method: "POST", headers: { authorization: "Bearer " + key },
  }));
  assert.equal((await result(restartResponse)).delivery, "delivered");
  assert.deepEqual((await receiver.read()).data.venues, []);
});
