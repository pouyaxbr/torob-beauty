import { createHmac, timingSafeEqual } from "node:crypto";
import { beautyResource } from "../beauty/appointments.ts";
import { scopedInventory } from "../booking/mixin-model.ts";
import type { DemoInventory } from "../booking/demo-inventory.ts";
import type { InventorySnapshot } from "../booking/inventory-actions.ts";
import type { Database, SqlExecutor } from "./database.ts";

const bodyLimit = 2 * 1024 * 1024;
const signatureWindow = 5 * 60;
type InventoryEvent = {
  type: "beauty.inventory.updated";
  version: 1;
  sequence: number;
  snapshot: InventorySnapshot;
};

export function publicBeautyInventory(data: DemoInventory): DemoInventory {
  const venues = scopedInventory({ revision: 0, data }).data.venues.filter(venue =>
    venue.beauty && venue.connection === "mixin" && venue.published && venue.torobStatus === "connected",
  ).map(({ discounts, subscription, connectionTrialGrantedAt, settingsCompletedAt, ...venue }) => venue);
  const salonIds = new Set(venues.map(venue => venue.id));
  const schedules = Object.fromEntries(Object.entries(data.schedules).filter(([key]) => {
    const [salonId, , resource] = key.split("/");
    return salonIds.has(salonId) && !!beautyResource(resource ?? "");
  }).map(([key, slots]) => [key, slots.map(({
    courtId, courtName, time, duration, price, available, state, calendarId, override, fixture, busy,
  }) => ({ courtId, courtName, time, duration, price, available, state, calendarId, override, fixture, busy }))]));
  return { version: 1, venues, schedules };
}

function signature(secret: string, timestamp: string, body: Buffer | string) {
  return createHmac("sha256", secret).update(timestamp).update(".").update(body).digest();
}

export function inventoryWebhookConfig() {
  const url = process.env.MIXIN_WEBHOOK_URL;
  const secret = process.env.MIXIN_WEBHOOK_SECRET;
  if (!url && !secret) return undefined;
  if (!url || !secret || secret.length < 24) throw new Error("Mixin webhook URL and secret are required");
  const target = new URL(url);
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(target.hostname);
  if (target.username || target.password || (target.protocol !== "https:" &&
      !(local && target.protocol === "http:" && process.env.VERCEL_ENV !== "production"))) {
    throw new Error("Mixin webhook requires an HTTPS destination");
  }
  return { url: target.href, secret };
}

export async function createInventoryOutbox(db: Database, config: { url: string; secret: string }) {
  // A full public snapshot supersedes older snapshots, so only the newest delivery needs retrying.
  await db.exec(`
    create table if not exists beauty_inventory_outbox (
      id integer primary key check (id=1),
      sequence integer not null,
      snapshot jsonb not null,
      delivered boolean not null default false,
      attempts integer not null default 0,
      next_attempt timestamptz not null default now()
    )
  `);
  async function enqueue(tx: SqlExecutor, snapshot: InventorySnapshot) {
    const publicData = publicBeautyInventory(snapshot.data);
    await tx.query(`
      insert into beauty_inventory_outbox (id, sequence, snapshot) values (1, 1, $1::jsonb)
      on conflict (id) do update set sequence=beauty_inventory_outbox.sequence+1, snapshot=excluded.snapshot,
        delivered=false, attempts=0, next_attempt=now()
      where beauty_inventory_outbox.snapshot->'data' is distinct from excluded.snapshot->'data'
    `, [JSON.stringify({ revision: snapshot.revision, data: publicData })]);
  }
  async function deliver() {
    const { rows: [pending] } = await db.query<{ sequence: number; snapshot: InventorySnapshot }>(`
      select sequence, snapshot from beauty_inventory_outbox where id=1 and not delivered and next_attempt<=now()
    `);
    if (!pending) return "idle";
    const event: InventoryEvent = { type: "beauty.inventory.updated", version: 1, ...pending };
    const body = JSON.stringify(event);
    const timestamp = String(Math.floor(Date.now() / 1000));
    let ok = false;
    try {
      const response = await fetch(config.url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-webhook-timestamp": timestamp,
          "x-webhook-signature": signature(config.secret, timestamp, body).toString("hex"),
        },
        body, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5000),
      });
      ok = response.ok;
      await response.body?.cancel();
    } catch {
      // The persisted record stays pending when DNS, transport, or the remote service fails.
    }
    if (ok) {
      await db.query("update beauty_inventory_outbox set delivered=true where id=1 and sequence=$1", [pending.sequence]);
      return "delivered";
    }
    await db.query(`
      update beauty_inventory_outbox set attempts=attempts+1,
        next_attempt=now()+least(900, 5*power(2, least(attempts, 8)))*interval '1 second'
      where id=1 and sequence=$1 and not delivered
    `, [pending.sequence]);
    return "retry";
  }
  return { enqueue, deliver };
}

export async function createInventoryReceiver(db: Database, secret: string) {
  if (secret.length < 24) throw new Error("Webhook secret must be configured");
  await db.exec(`
    create table if not exists beauty_inventory_projection (
      id integer primary key check (id=1), sequence integer not null, snapshot jsonb not null
    )
  `);
  async function receive(request: Request) {
    const timestamp = request.headers.get("x-webhook-timestamp") ?? "";
    const supplied = request.headers.get("x-webhook-signature") ?? "";
    if (!/^\d{10}$/.test(timestamp) || !/^[0-9a-f]{64}$/.test(supplied) ||
        Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp)) > signatureWindow) {
      return new Response(null, { status: 401 });
    }
    const reader = request.body?.getReader();
    if (!reader) return new Response(null, { status: 400 });
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > bodyLimit) {
          await reader.cancel();
          return new Response(null, { status: 413 });
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    const body = Buffer.concat(chunks);
    if (!timingSafeEqual(Buffer.from(supplied, "hex"), signature(secret, timestamp, body))) {
      return new Response(null, { status: 401 });
    }
    let event: InventoryEvent;
    try { event = JSON.parse(body.toString("utf8")); }
    catch { return new Response(null, { status: 400 }); }
    if (event?.type !== "beauty.inventory.updated" || event.version !== 1 ||
        !Number.isInteger(event.sequence) || event.sequence < 1 || event.sequence > 2147483647 ||
        !Number.isInteger(event.snapshot?.revision) || event.snapshot.revision < 0 ||
        event.snapshot.data?.version !== 1 || !Array.isArray(event.snapshot.data.venues) ||
        !event.snapshot.data.schedules || typeof event.snapshot.data.schedules !== "object" ||
        Array.isArray(event.snapshot.data.schedules)) {
      return new Response(null, { status: 400 });
    }
    await db.query(`
      insert into beauty_inventory_projection (id, sequence, snapshot) values (1, $1, $2::jsonb)
      on conflict (id) do update set sequence=excluded.sequence, snapshot=excluded.snapshot
      where beauty_inventory_projection.sequence < excluded.sequence
    `, [event.sequence, JSON.stringify(event.snapshot)]);
    return new Response(null, { status: 204 });
  }

  async function read() {
    const { rows: [row] } = await db.query<{ snapshot: InventorySnapshot }>(
      "select snapshot from beauty_inventory_projection where id=1",
    );
    return row?.snapshot;
  }
  return { receive, read };
}
