import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { createInventoryStore } from "../src/lib/server/inventory-store.ts";
import { createResourceImages } from "../src/lib/server/resource-images.ts";
import { createMixinAccounts } from "../src/lib/server/mixin-accounts.ts";
import { scopedInventory } from "../src/lib/booking/mixin-model.ts";
import { managedSlots } from "../src/lib/booking/demo-inventory.ts";
test("account, session, onboarding and owner isolation persist in PostgreSQL", async () => {
  const db = new PGlite();
  try {
    const store = await createInventoryStore(db),
      auth = await createMixinAccounts(db);
    const a = await auth.register({
        name: "مدیر اول",
        email: "first@example.test",
        password: "Test-only-password-456",
      }),
      b = await auth.register({
        name: "مدیر دوم",
        email: "second@example.test",
        password: "Test-only-password-789",
      });
    assert.equal((await auth.current(a.token)).email, "first@example.test");
    assert.equal(Math.round((new Date(a.account.trialEndsAt) - new Date(a.account.createdAt)) / 86400000), 7);
    await auth.updateProfile(a.account, {
      name: "مدیر ویرایش شده",
      phone: "۰۹۱۲۱۲۳۴۵۶۷",
      email: "not-changed@example.test",
    });
    assert.equal((await auth.current(a.token)).name, "مدیر ویرایش شده");
    assert.equal((await auth.current(a.token)).phone, "09121234567");
    assert.equal((await auth.current(a.token)).email, "first@example.test");
    assert.equal((await auth.current(b.token)).name, "مدیر دوم");
    const stored = (
      await db.query("select password_hash from mixin_accounts where id=$1", [
        a.account.id,
      ])
    ).rows[0];
    assert.ok(!stored.password_hash.includes("Test-only"));
    await assert.rejects(
      () => auth.login({ email: "first@example.test", password: "wrong" }),
      (e) => e.status === 401,
    );
    await assert.rejects(
      () =>
        auth.register({
          name: "مدیر",
          email: "first@example.test",
          password: "Another-password-123",
        }),
      (e) => e.status === 409,
    );
    const info = {
      activity: "sports",
      sports: ["tennis", "padel"],
      facilities: ["پارکینگ"],
      clubName: "باشگاه اول",
      slug: "club-first",
      district: "تهران، غرب",
      region: "west",
    };
    const own = await auth.onboard(a.account, info);
    assert.equal(await auth.onboard(a.account, info), own);
    await assert.rejects(
      () => auth.onboard(b.account, { ...info, clubName: "باشگاه دوم" }),
      (e) => e.status === 409,
    );
    const second = await auth.onboard(b.account, {
      ...info,
      slug: "club-second",
      clubName: "باشگاه دوم",
      regions: ["south"],
      coordinate: [35.809, 51.492],
    });
    let snapshot = await store.read();
    const northeast = snapshot.data.venues.find((v) => v.id === second);
    assert.deepEqual(northeast.regions, ["north", "east"]);
    assert.deepEqual(northeast.coordinate, [35.809, 51.492]);
    assert.equal(
      scopedInventory(snapshot).data.venues.some((v) => v.id === own),
      false,
    );
    assert.equal(scopedInventory(snapshot, own).data.venues.length, 1);
    await assert.rejects(
      () =>
        store.mutate(
          { type: "site-status", venueId: second, published: true },
          snapshot.revision,
          randomUUID(),
          own,
        ),
      (e) => e.status === 403,
    );
    const images = await createResourceImages(db);
    const photo = await images.upload(own, {
      mime: "image/png",
      data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6l0sAAAAASUVORK5CYII=",
    });
    assert.equal(await images.read(photo), null);
    assert.ok(await images.read(photo, own));
    snapshot = await store.mutate(
      {
        type: "add-court",
        photos: [photo],
        venueId: own,
        id: "court-" + randomUUID(),
        name: "زمین ۱",
        sport: "tennis",
        surface: "هاردکورت",
        indoor: false,
      },
      snapshot.revision,
      randomUUID(),
      own,
    );
    const venue = snapshot.data.venues.find((v) => v.id === own),
      court = venue.courts[0];
    assert.deepEqual(venue.sports, ["tennis", "padel"]);
    await assert.rejects(
      () =>
        store.mutate(
          {
            type: "put-slot",
            venueId: own,
            courtId: court.id,
            date: "2026-12-10",
            slot: {
              time: "08:00",
              duration: 60,
              price: 100000,
              state: "open",
              available: true,
            },
          },
          snapshot.revision,
          randomUUID(),
          own,
        ),
      /برنامه هفتگی/,
    );
    await assert.rejects(
      () =>
        store.mutate(
          {
            type: "add-court",
            venueId: second,
            id: "court-" + randomUUID(),
            name: "غیرمجاز",
            sport: "tennis",
            surface: "هاردکورت",
            indoor: false,
            photos: [photo],
          },
          snapshot.revision,
          randomUUID(),
          second,
        ),
      /عکس/,
    );

    assert.equal(
      managedSlots(snapshot.data, venue, "2026-12-10", "tennis", court.id)
        .length,
      0,
    );
    await assert.rejects(() =>
      store.mutate(
        { type: "site-status", venueId: own, torobStatus: "connected" },
        snapshot.revision,
        randomUUID(),
        own,
      ),
    );
    snapshot = await store.mutate(
      { type: "site-status", venueId: own, published: true },
      snapshot.revision,
      randomUUID(),
      own,
    );
    snapshot = await store.mutate(
      { type: "site-status", venueId: own, torobStatus: "requested" },
      snapshot.revision,
      randomUUID(),
      own,
    );
    snapshot = await store.mutate(
      { type: "site-status", venueId: own, torobStatus: "connected" },
      snapshot.revision,
      randomUUID(),
      own,
    );
    assert.equal(
      scopedInventory(snapshot).data.venues.some((v) => v.id === own),
      true,
    );
    const logged = await auth.login({
      email: " FIRST@example.test ",
      password: "Test-only-password-456",
    });
    assert.equal(logged.account.venueId, own);
    await auth.logout(logged.token);
    assert.equal(await auth.current(logged.token), null);
    await db.query(
      "update mixin_sessions set expires_at=now()-interval '1 second'",
    );
    assert.equal(await auth.current(a.token), null);
  } finally {
    await db.close();
  }
});

test("password changes verify the existing secret and revoke other sessions while retaining the current session", async () => {
  const db = new PGlite();
  try {
    const auth = await createMixinAccounts(db),
      oldPassword = "Synthetic-old-secret-123",
      newPassword = "Synthetic-new-secret-456";
    const registered = await auth.register({
      name: "تست رمز",
      email: "password@example.test",
      password: oldPassword,
    });
    const other = await auth.login({
      email: registered.account.email,
      password: oldPassword,
    });
    await assert.rejects(
      () =>
        auth.changePassword(
          registered.account,
          { currentPassword: "incorrect", newPassword },
          registered.token,
        ),
      /رمز فعلی درست نیست/,
    );
    await assert.rejects(
      () =>
        auth.changePassword(
          registered.account,
          { currentPassword: oldPassword, newPassword: "short" },
          registered.token,
        ),
      /۱۰/,
    );
    assert.ok(await auth.current(other.token));
    await auth.changePassword(
      registered.account,
      { currentPassword: oldPassword, newPassword },
      registered.token,
    );
    assert.ok(await auth.current(registered.token));
    assert.equal(await auth.current(other.token), null);
    await assert.rejects(
      () =>
        auth.login({ email: registered.account.email, password: oldPassword }),
      /درست نیست/,
    );
    assert.ok(
      (
        await auth.login({
          email: registered.account.email,
          password: newPassword,
        })
      ).account,
    );
  } finally {
    await db.close();
  }
});
