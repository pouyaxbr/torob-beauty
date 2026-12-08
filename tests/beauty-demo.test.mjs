import { test } from "node:test";
import assert from "node:assert/strict";
import {
  allDemoSlots,
  venueProviders,
  candidates,
  demoSlots,
  daySummary,
  venueServices,
} from "../src/lib/beauty/demo.ts";
const selection = {
  audience: "women",
  category: "hair",
  serviceId: "color",
  date: "2026-12-10",
};
const now = Date.parse("2026-12-10T12:01:00+03:30");
test("beauty discovery keeps the chosen audience and category", () => {
  for (const audience of ["men", "women"])
    for (const category of ["hair", "nails", "makeup", "lashes", "skin"]) {
      const s = { ...selection, audience, category };
      assert.equal(
        candidates(s).length,
        audience === "men" && ["nails", "makeup", "lashes"].includes(category)
          ? 0
          : 4,
      );
      for (const v of candidates(s))
        for (const service of venueServices(v, s)) {
          assert.ok(service.audiences.includes(audience));
          assert.equal(service.category, category);
        }
    }
});
test("appointments exclude elapsed times and respect duration, closing time and discount", () => {
  const v = candidates(selection)[0],
    spec = venueServices(v, selection).find(
      (s) => s.id === selection.serviceId,
    );
  const slots = demoSlots(v, selection, selection.date, now);
  assert.ok(slots.length);
  for (const s of slots) {
    const begin = Date.parse(`${selection.date}T${s.time}:00+03:30`),
      end = Date.parse(`${selection.date}T${s.end}:00+03:30`);
    assert.ok(begin > now);
    assert.equal(end - begin, spec.duration * 60000);
    assert.ok(s.end <= "21:00");
    assert.equal(s.price, Math.round(s.originalPrice * (1 - v.discount / 100)));
  }
});
test("contact route never invents available appointments", () => {
  assert.deepEqual(
    demoSlots(
      candidates(selection).find((v) => v.connection === "contact"),
      selection,
      selection.date,
      0,
    ),
    [],
  );
});
test("a salon calendar summary only counts that salon and selected service", () => {
  const future = { ...selection, date: "2099-01-05" },
    v = candidates(future)[0],
    slots = demoSlots(v, future);
  const summary = daySummary(future, future.date, v);
  assert.equal(summary.count, slots.length);
  assert.equal(summary.minimum, Math.min(...slots.map((s) => s.price)));
  assert.equal(
    daySummary({ ...future, serviceId: null }, future.date, v).count,
    venueServices(v, future).flatMap((s) =>
      demoSlots(v, { ...future, serviceId: s.id }),
    ).length,
  );
});

test("salon calendar preserves booked and closed slots and keeps staff schedules separate", () => {
  const s = { ...selection, date: "2099-01-05" },
    v = candidates(s)[0],
    slots = allDemoSlots(v, s, s.date, 0);
  assert.ok(slots.some((x) => x.state === "reserved"));
  assert.ok(slots.some((x) => x.state === "closed"));
  for (const person of venueProviders(v)) {
    const appointments = slots.filter((x) => x.provider === person);
    assert.ok(appointments.length);
    for (let i = 1; i < appointments.length; i++)
      assert.ok(appointments[i].time >= appointments[i - 1].end);
    const free = appointments.filter((x) => x.available);
    assert.equal(daySummary(s, s.date, v, person).count, free.length);
  }
  assert.ok(demoSlots(v, s, s.date, 0).every((x) => x.available));
});

test("public nail filters offer only the two packages and retain legacy service metadata", async () => {
  const { publicServicesFor, servicesFor } = await import("../src/lib/beauty/catalog.ts");
  assert.deepEqual(publicServicesFor("women", "nails").map(service => service.id), ["gel-manicure", "gel-pedicure"]);
  assert.ok(servicesFor("women", "nails").some(service => service.id === "nail-repair"));
});

test("compact salon addresses retain the street and omit premises details", async () => {
  const { compactSalonAddress } = await import("../src/lib/beauty/address.ts");
  assert.equal(compactSalonAddress("تهران، سعادت‌آباد، بلوار دریا، چهارراه مسجد، پلاک ۴۹، طبقه ۵"),
    "تهران، محدوده سعادت‌آباد، بلوار دریا");
  assert.equal(compactSalonAddress("تهران، خیابان لبافی‌نژاد، پلاک ۱۵", "فلسطین"),
    "تهران، محدوده فلسطین، خیابان لبافی‌نژاد");
});

test("external published prices stay scoped to the matching service and never produce calendar slots", async () => {
  const { shortlistedBeautyVenues } = await import("../src/lib/beauty-crawler/shortlist.ts");
  const farimah = shortlistedBeautyVenues().find(venue => venue.id === "shortlist-farimah");
  assert.equal(venueServices(farimah, selection).find(service => service.id === "color").price, 400000);
  const nails = { ...selection, category: "nails", serviceId: "gel-manicure" };
  assert.equal(venueServices(farimah, nails)[0].price, 0);
  assert.deepEqual(demoSlots(farimah, nails), []);
});

test("full grooming leads the male service choices on public and combined-audience lists", async () => {
  const { publicServicesFor } = await import("../src/lib/beauty/catalog.ts");
  const { beautyServiceOptions } = await import("../src/lib/beauty/mixin.ts");
  assert.equal(publicServicesFor("men", "hair")[0].id, "full-grooming");
  assert.equal(beautyServiceOptions(["women", "men"])[0].id, "full-grooming");
  assert.equal(publicServicesFor("women", "hair")[0].id, "haircut");
});


test("lash and brow choices follow the approved order in Torob and Mixin", async () => {
  const { publicServicesFor } = await import("../src/lib/beauty/catalog.ts");
  const { beautyServiceOptions } = await import("../src/lib/beauty/mixin.ts");
  const order = ["lash-lift", "lash-tint", "lash-extension", "lash-refill", "lash-removal", "brow", "brow-lift", "brow-tint"];
  assert.deepEqual(publicServicesFor("women", "lashes").map(s => s.id), order);
  assert.deepEqual(beautyServiceOptions("women").filter(s => s.category === "lashes").map(s => s.id), order);
  assert.deepEqual(publicServicesFor("men", "lashes"), []);
});
