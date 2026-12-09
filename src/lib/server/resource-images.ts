import { randomUUID } from "node:crypto";
import type {Database} from "./database.ts";
import type { DemoInventory } from "../booking/demo-inventory.ts";
export async function createResourceImages(db: Database) {
  await db.exec(
    "create table if not exists mixin_court_images(id uuid primary key,venue_id text not null,mime text not null,data text not null,bytes integer not null,created_at timestamptz not null default now())",
  );
  return {
    async upload(venueId: string, input: any) {
      if (
        typeof input?.data !== "string" ||
        input.data.length > 2800000 ||
        !["image/jpeg", "image/png", "image/webp"].includes(input.mime)
      )
        throw Error("تصویر معتبر نیست.");
      const b = Buffer.from(input.data, "base64");
      const valid =
        input.mime === "image/jpeg"
          ? b[0] === 255 && b[1] === 216 && b[2] === 255
          : input.mime === "image/png"
            ? b
                .subarray(0, 8)
                .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
            : b.toString("ascii", 0, 4) === "RIFF" &&
              b.toString("ascii", 8, 12) === "WEBP";
      if (!valid || !b.length || b.length > 2 * 1024 * 1024)
        throw Error(
          "عکس باید JPEG، PNG یا WebP و حداکثر ۲ مگابایت پس از بهینه سازی باشد.",
        );
      const totals = (
        await db.query<{ n: string }>(
          "select count(*) n from mixin_court_images where venue_id=$1",
          [venueId],
        )
      ).rows[0];
      if (Number(totals.n) > 100)
        throw Error("تعداد تصاویر این نمونه به سقف مجاز رسیده است.");
      const id = randomUUID();
      await db.query(
        "insert into mixin_court_images(id,venue_id,mime,data,bytes)values($1,$2,$3,$4,$5)",
        [id, venueId, input.mime, b.toString("base64"), b.length],
      );
      return id;
    },
    async read(id: string, ownerVenue?: string) {
      if (!/^[a-f0-9-]{36}$/.test(id)) return null;
      const img = (
        await db.query<{ venue_id: string; mime: string; data: string }>(
          "select venue_id,mime,data from mixin_court_images where id=$1",
          [id],
        )
      ).rows[0];
      if (!img) return null;
      const data = (
        await db.query<{ data: DemoInventory }>(
          "select data from sport_demo_inventory where id=1",
        )
      ).rows[0].data;
      const venue = data.venues.find((v) => v.id === img.venue_id);
      if (
        !venue ||
        (venue.id !== ownerVenue &&
          (!venue.published ||
            !venue.courts.some((c) => c.photos?.includes(id))))
      )
        return null;
      return { mime: img.mime, data: img.data };
    },
  };
}
