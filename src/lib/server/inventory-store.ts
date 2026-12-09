import {backfillBookingOrderNumbers} from "../beauty/booking-orders.ts";
import {migrateManagedDiscountCodes} from "../booking/discounts.ts";
import {trialPeriod} from "../booking/mixin-model.ts";
import { createHash } from "node:crypto";
import type {Database, SqlExecutor} from "./database.ts";
import {
  initialInventory,
  type DemoInventory,
} from "../booking/demo-inventory.ts";
import {
  applyInventoryAction,
  type InventoryAction,
  type InventorySnapshot,
} from "../booking/inventory-actions.ts";
import {slotHasStarted} from "../booking/calendar.ts";
import { enableRollingCalendars } from "../booking/calendar.ts";
import { backfillOrderNumbers } from "../booking/orders.ts";
export class InventoryError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
export async function createInventoryStore(db: Database,clock:()=>number=Date.now, onChange?: (tx: SqlExecutor, snapshot: InventorySnapshot) => Promise<void>) {
  await db.exec(`
    create table if not exists sport_demo_inventory (
      id integer primary key check (id = 1), revision integer not null check (revision >= 0), data jsonb not null
    );
    create table if not exists sport_demo_inventory_requests (
      id uuid primary key, fingerprint text not null, revision integer not null
    );
  `);
  await db.query(
    "insert into sport_demo_inventory values (1, 0, $1::jsonb) on conflict do nothing",
    [JSON.stringify(initialInventory)],
  );
  await db.transaction(async (tx) => {
    const row = (
      await tx.query<InventorySnapshot>(
        "select data, revision from sport_demo_inventory where id = 1 for update",
      )
    ).rows[0];
    const data = backfillBookingOrderNumbers(migrateManagedDiscountCodes(enableRollingCalendars(backfillOrderNumbers(row.data))));
    if (data !== row.data)
      await tx.query(
        "update sport_demo_inventory set data=$1::jsonb, revision=revision+1 where id=1",
        [JSON.stringify(data)],
      );
  });
  async function read(): Promise<InventorySnapshot> {
    const result = await db.query<{ data: DemoInventory; revision: number }>(
      "select data, revision from sport_demo_inventory where id = 1",
    );
    return result.rows[0];
  }
  async function mutate(
    action: InventoryAction,
    revision: number,
    requestId: string,
    ownerVenueId?: string,
  ): Promise<InventorySnapshot> {
    if (
      !Number.isSafeInteger(revision) ||
      revision < 0 ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        requestId,
      )
    )
      throw new InventoryError("شناسه درخواست معتبر نیست.");
    const fingerprint = createHash("sha256")
      .update(JSON.stringify({ action, revision, ownerVenueId }))
      .digest("hex");
    return db.transaction(async (tx) => {
      // A single locked version is sufficient for the small demo catalog. All mutations share this transaction.
      const row = (
        await tx.query<InventorySnapshot>(
          "select data, revision from sport_demo_inventory where id = 1 for update",
        )
      ).rows[0];
      const previous = (
        await tx.query<{ fingerprint: string }>(
          "select fingerprint from sport_demo_inventory_requests where id = $1::uuid",
          [requestId],
        )
      ).rows[0];
      if (previous) {
        if (previous.fingerprint !== fingerprint)
          throw new InventoryError(
            "شناسه تکراری برای درخواست متفاوت قابل استفاده نیست.",
            409,
          );
        return row;
      }
      if (row.revision !== revision)
        throw new InventoryError(
          "تقویم تغییر کرده؛ اطلاعات تازه شد. دوباره انتخابت را بررسی کن.",
          409,
        );
      if (
        ownerVenueId &&
        (action?.type === "update-venue"
          ? action.venue?.id
          : action?.venueId) !== ownerVenueId
      )
        throw new InventoryError("دسترسی به این باشگاه نداری.", 403);
      if (ownerVenueId && action.type === "put-slot" && !action.originalTime)
        throw new InventoryError("سانس تازه را در برنامه هفتگی بساز.");
      if(action.type==='beauty-cart-checkout'&&Array.isArray(action.items)&&action.items.some(item=>slotHasStarted(item.date,item.time,clock())))throw new InventoryError("زمان یکی از نوبت‌ها گذشته است.",409);
      const booking=action.type==="append-booking-item" ? action.target : action.type==="demo-checkout" || (action.type==="set-slot-state" && action.state==="reserved") ? action : action.type==="edit-reservation" && (action.target?.date!==action.date || action.target?.time!==action.time || action.target?.courtId!==action.courtId) ? action.target : null;
      if(booking && slotHasStarted(booking.date,booking.time,clock()))throw new InventoryError("زمان شروع این سانس گذشته؛ سانس دیگری را انتخاب کن.",409);
      const courtPhotos =
        action.type === "add-court"
          ? [{ photos: action.photos }]
          : action.type === "update-venue"
            ? action.venue.courts.filter((c) => c.photos)
            : [];
      for (const court of courtPhotos) {
        if (
          !Array.isArray(court.photos) ||
          !court.photos.length ||
          court.photos.length > 5
        )
          throw new InventoryError("۱ تا ۵ عکس برای زمین انتخاب کن.");
        const images = await tx.query<{ venue_id: string; bytes: number }>(
          "select venue_id,bytes from mixin_court_images where id=any($1::uuid[])",
          [court.photos],
        );
        const venueId =
          action.type === "update-venue"
            ? action.venue.id
            : action.type === "add-court"
              ? action.venueId
              : "";
        if (
          images.rows.length !== court.photos.length ||
          images.rows.some((i) => i.venue_id !== venueId) ||
          images.rows.reduce((s, i) => s + i.bytes, 0) > 5 * 1024 * 1024
        )
          throw new InventoryError(
            "عکس ها باید متعلق به همین مجموعه و مجموعا حداکثر ۵ مگابایت باشند.",
          );
      }
      let data: DemoInventory;
      try {
        let trustedAction=action;
        if(ownerVenueId && action.type==="activate-torob-offer"){
          const account=(await tx.query<{created_at:string;trial_ends_at:string}>("select created_at,trial_ends_at from mixin_accounts where venue_id=$1",[ownerVenueId])).rows[0];
          if(!account)throw new InventoryError("حساب مجموعه پیدا نشد.");
          const venue=row.data.venues.find(v=>v.id===ownerVenueId)!;
          const base=trialPeriod({createdAt:new Date(account.created_at).toISOString(),trialEndsAt:new Date(account.trial_ends_at).toISOString()},{...venue,torobOffer:undefined});
          trustedAction={...action,baseEndsAt:new Date(base.endsAt).toISOString()};
        }
        data = applyInventoryAction(row.data, trustedAction);
      } catch (error) {
        throw new InventoryError(
          error instanceof Error ? error.message : "اطلاعات معتبر نیست.",
        );
      }
      const next = { data, revision: row.revision + 1 };
      await tx.query(
        "update sport_demo_inventory set data = $1::jsonb, revision = $2 where id = 1",
        [JSON.stringify(next.data), next.revision],
      );
      await tx.query(
        "insert into sport_demo_inventory_requests values ($1::uuid, $2, $3)",
        [requestId, fingerprint, next.revision],
      );
      await onChange?.(tx, next);
      return next;
    });
  }
  return { read, mutate };
}
