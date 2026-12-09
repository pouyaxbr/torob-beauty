import {availableForNewSetup} from "../beauty/catalog.ts";
import {beautyServiceOptions,validateBeautySetup} from "../beauty/mixin.ts";
import {beautyAmenities} from "../beauty/demo.ts";
import {
  regionOptions,
  validCoordinate,
  suggestRegions,
} from "../booking/location.ts";
import {
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import type {Database} from "./database.ts";
import type { MixinAccount } from "../booking/mixin-model.ts";
import type { DemoInventory } from "../booking/demo-inventory.ts";
import { reservationPlan, facilityOptions } from "../booking/mixin-model.ts";
import { InventoryError } from "./inventory-store.ts";
import { latinDigits } from "../shared/numbers.ts";
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export async function createMixinAccounts(db: Database) {
  await db.exec(
    `create table if not exists mixin_accounts(id uuid primary key,email text unique not null,password_hash text not null,name text not null,venue_id text unique,site_slug text unique,trial_ends_at timestamptz not null,created_at timestamptz not null default now());create table if not exists mixin_sessions(token_hash text primary key,account_id uuid not null references mixin_accounts(id),expires_at timestamptz not null);`,
  );
  await db.exec(
    "alter table mixin_accounts add column if not exists phone text not null default ''",
  );
  const publicAccount = (row: any): MixinAccount => ({
    id: row.id,
    email: row.email,
    name: row.name,
    phone: row.phone || "",
    venueId: row.venue_id,
    trialEndsAt: new Date(row.trial_ends_at).toISOString(),
    createdAt: new Date(row.created_at).toISOString(),
  });
  async function session(accountId: string) {
    const token = randomBytes(32).toString("hex");
    await db.query(
      "insert into mixin_sessions values($1,$2,now()+interval '7 days')",
      [hash(token), accountId],
    );
    return token;
  }
  async function current(
    token: string | undefined,
  ): Promise<MixinAccount | null> {
    if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
    const rows = await db.query(
      "select a.* from mixin_accounts a join mixin_sessions s on s.account_id=a.id where s.token_hash=$1 and s.expires_at>now()",
      [hash(token)],
    );
    return rows.rows[0] ? publicAccount(rows.rows[0]) : null;
  }
  async function register(input: any) {
    const email = String(input?.email || "")
        .trim()
        .toLowerCase(),
      name = String(input?.name || "").trim(),
      password = input?.password;
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 180 ||
      name.length < 2 ||
      name.length > 80 ||
      typeof password !== "string" ||
      password.length < 10 ||
      password.length > 128
    )
      throw new InventoryError(
        "نام، ایمیل و رمز دست کم ۱۰ کاراکتری را درست وارد کن.",
      );
    const salt = randomBytes(16).toString("hex"),
      passwordHash =
        salt + ":" + scryptSync(password, salt, 64).toString("hex"),
      id = randomUUID();
    try {
      await db.query(
        "insert into mixin_accounts(id,email,password_hash,name,trial_ends_at)values($1,$2,$3,$4,now()+($5 * interval '1 day'))",
        [id, email, passwordHash, name, reservationPlan.trialDays],
      );
    } catch (e: any) {
      if (e.code === "23505")
        throw new InventoryError("این ایمیل قبلا ثبت شده؛ وارد حسابت شو.", 409);
      throw e;
    }
    const token = await session(id);
    return { token, account: await current(token) };
  }
  async function login(input: any) {
    const email = String(input?.email || "")
        .trim()
        .toLowerCase(),
      password = input?.password;
    if (typeof password !== "string" || password.length > 128)
      throw new InventoryError("ایمیل یا رمز درست نیست.", 401);
    const row = (
      await db.query<{ password_hash: string; id: string }>(
        "select id,password_hash from mixin_accounts where email=$1",
        [email],
      )
    ).rows[0];
    const [salt, expected] = row?.password_hash.split(":") || [
      "dummy-salt",
      "0".repeat(128),
    ];
    const actual = scryptSync(password, salt, 64),
      target = Buffer.from(expected, "hex");
    if (
      !row ||
      actual.length !== target.length ||
      !timingSafeEqual(actual, target)
    )
      throw new InventoryError("ایمیل یا رمز درست نیست.", 401);
    const token = await session(row.id);
    return { token, account: await current(token) };
  }
  async function logout(token: string) {
    await db.query("delete from mixin_sessions where token_hash=$1", [
      hash(token),
    ]);
  }
  async function onboard(account: MixinAccount, input: any) {
    const beauty=input?.activity==="beauty";
    const accepted=input?.audiences;
    const validAudience=Array.isArray(accepted) && accepted.length>0 && accepted.length<=2 && new Set(accepted).size===accepted.length && accepted.every((a:unknown)=>a==="women"||a==="men");
    const validServices=beauty && validAudience && Array.isArray(input.serviceIds) && input.serviceIds.length>0 && input.serviceIds.every((id:unknown)=>beautyServiceOptions(accepted).some(s=>s.id===id && availableForNewSetup(s,accepted)));
    const regions = validCoordinate(input?.coordinate)
      ? suggestRegions(input.coordinate)
      : Array.isArray(input?.regions)
        ? [...new Set(input.regions)]
        : [input?.region];
    if (
      (beauty ? !validServices : (input?.activity!=="sports" || !Array.isArray(input.sports) || !input.sports.length || input.sports.some((s:unknown)=>!["tennis","padel"].includes(s as string)))) ||
      !Array.isArray(input.facilities) ||
      input.facilities.some(
        (s: unknown) => !(beauty ? beautyAmenities : facilityOptions).includes(s as string),
      ) ||
      typeof input.clubName !== "string" ||
      input.clubName.trim().length < 2 ||
      input.clubName.length > 120 ||
      typeof input.district !== "string" ||
      !input.district.trim() ||
      input.district.length > 180 ||
      !regions.length ||
      regions.length > 5 ||
      regions.some((r) => !regionOptions.some((option) => option.id === r)) ||
      ((beauty || input.coordinate !== undefined) && !validCoordinate(input.coordinate)) ||
      !String(input.slug || "").match(/^[a-z][a-z0-9-]{2,30}$/)
    )
      throw new InventoryError(
        "اطلاعات سالن را کامل کن؛ نام سایت باید با حروف انگلیسی باشد.",
      );
    return db.transaction(async (tx) => {
      const owner = (
        await tx.query<{ venue_id: string | null }>(
          "select venue_id from mixin_accounts where id=$1 for update",
          [account.id],
        )
      ).rows[0];
      if (owner.venue_id) return owner.venue_id;
      const row = (
        await tx.query<{ data: DemoInventory; revision: number }>(
          "select data,revision from sport_demo_inventory where id=1 for update",
        )
      ).rows[0];
      const id = "club-" + randomUUID();
      const venue = {
        id,
        siteSlug: input.slug,
        published: false,
        torobStatus: "off" as const,
        name: input.clubName.trim(),
        district: input.district.trim(),
        region: regions[0] as import("../booking/location.ts").Region,
        regions: regions as import("../booking/location.ts").Region[],
        coordinate: (input.coordinate || [35.72, 51.38]) as [number, number],
        sports: (beauty ? [] : [...new Set(input.sports)]) as ("tennis" | "padel")[],
        ...(beauty ? {beauty:validateBeautySetup({audience:accepted[0],audiences:accepted,serviceIds:[...new Set(input.serviceIds)] as string[],staff:[],calendars:[],disabledServiceIds:[]})} : {}),
        appearance:{mode:"light" as const,color:"red" as const},
        rating: 0,
        reviews: 0,
        surface: "هاردکورت",
        indoor: false,
        amenities: [...new Set(input.facilities)] as string[],
        rental: false,
        extras: [],
        connection: "mixin" as const,
        color: "#464a91",
        price: 0,
        courts: [],
        services: [],
      };
      try {
        await tx.query(
          "update mixin_accounts set venue_id=$1,site_slug=$2 where id=$3",
          [id, input.slug, account.id],
        );
      } catch (e: any) {
        if (e.code === "23505")
          throw new InventoryError(
            "این نام سایت قبلا انتخاب شده؛ یک نام دیگر بنویس.",
            409,
          );
        throw e;
      }
      await tx.query(
        "update sport_demo_inventory set data=$1::jsonb,revision=revision+1 where id=1",
        [JSON.stringify({ ...row.data, venues: [...row.data.venues, venue] })],
      );
      return id;
    });
  }
  async function updateProfile(account: MixinAccount, input: any) {
    const name = String(input?.name || "").trim(),
      phone = latinDigits(String(input?.phone || "")).replace(/\s/g, "");
    if (
      name.length < 2 ||
      name.length > 80 ||
      (phone && !/^09[0-9]{9}$/.test(phone))
    )
      throw new InventoryError("نام و شماره موبایل را درست وارد کن.");
    await db.query("update mixin_accounts set name=$1,phone=$2 where id=$3", [
      name,
      phone,
      account.id,
    ]);
  }
  async function changePassword(
    account: MixinAccount,
    input: any,
    token: string,
  ) {
    const old = input?.currentPassword,
      next = input?.newPassword;
    if (
      typeof old !== "string" ||
      old.length > 128 ||
      typeof next !== "string" ||
      next.length < 10 ||
      next.length > 128
    )
      throw new InventoryError(
        "رمز فعلی و رمز جدید دست کم ۱۰ کاراکتری را وارد کن.",
      );
    if (old === next)
      throw new InventoryError("رمز جدید باید با رمز فعلی متفاوت باشد.");
    await db.transaction(async (tx) => {
      const row = (
        await tx.query<{ password_hash: string }>(
          "select password_hash from mixin_accounts where id=$1 for update",
          [account.id],
        )
      ).rows[0];
      const [salt, expected] = row?.password_hash.split(":") ?? [
          "dummy",
          "0".repeat(128),
        ],
        actual = scryptSync(old, salt, 64),
        target = Buffer.from(expected, "hex");
      if (
        !row ||
        actual.length !== target.length ||
        !timingSafeEqual(actual, target)
      )
        throw new InventoryError("رمز فعلی درست نیست.", 400);
      const nextSalt = randomBytes(16).toString("hex"),
        passwordHash =
          nextSalt + ":" + scryptSync(next, nextSalt, 64).toString("hex");
      await tx.query("update mixin_accounts set password_hash=$1 where id=$2", [
        passwordHash,
        account.id,
      ]);
      await tx.query(
        "delete from mixin_sessions where account_id=$1 and token_hash<>$2",
        [account.id, hash(token)],
      );
    });
  }
  return {
    register,
    login,
    logout,
    current,
    onboard,
    updateProfile,
    changePassword,
  };
}
