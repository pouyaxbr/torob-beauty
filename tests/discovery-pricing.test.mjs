import { test } from "node:test";
import assert from "node:assert/strict";
import {
  matchesVenue,
  clampPriceRange,
  summarizeSlots,
} from "../src/lib/booking/filters.ts";
import { venues } from "../src/lib/booking/catalog.ts";
import { parseTorobProducts } from "../src/lib/beauty-crawler/torob-products.ts";
const base = {
  regions: [],
  surfaces: [],
  covers: [],
  amenities: [],
  extras: [],
};
test("time and price filters preserve all free times while pricing only matching slots", () => {
  const slots = [
    { time: "08:00", duration: 60, price: 600, available: true },
    { time: "09:00", duration: 60, price: 900, available: true },
    { time: "10:00", duration: 60, price: 1000, available: false },
    { time: "18:00", duration: 60, price: 1200, available: true },
  ];
  const result = summarizeSlots(slots, { start: 540, end: 660 }, [800, 1100]);
  assert.deepEqual(
    result.times.map((slot) => slot.time),
    ["08:00", "09:00", "18:00"],
  );
  assert.deepEqual([...result.matchingTimes], ["09:00"]);
  assert.equal(result.minimum, 900);
  assert.equal(result.available.length, 1);
  assert.equal(
    summarizeSlots(slots, { start: 600, end: 660 }, null).available.length,
    0,
  );
});
test("multi-select uses alternatives within a group and requirements across groups", () => {
  const options = {
    ...base,
    regions: ["west", "north"],
    covers: ["indoor", "outdoor"],
    amenities: ["پارکینگ"],
    extras: ["اجاره راکت"],
  };
  assert.deepEqual(
    venues.filter((v) => matchesVenue(v, "tennis", options)).map((v) => v.id),
    ["sarv", "mehr"],
  );
  assert.deepEqual(
    venues
      .filter((v) =>
        matchesVenue(v, "tennis", { ...options, covers: ["indoor"] }),
      )
      .map((v) => v.id),
    ["sarv", "mehr"],
  );
});
test("price starts at full result bounds and clamps safely when day or filters change", () => {
  assert.deepEqual(clampPriceRange(null, [850000, 1400000]), [850000, 1400000]);
  assert.deepEqual(
    clampPriceRange([700000, 1000000], [1100000, 1500000]),
    [1100000, 1100000],
  );
});
test("catalog parser returns real product fields, deduplicates and rejects incomplete cards", () => {
  const card = `<div class="ProductCard_desktop_card__x"><img src="https://image.torob.com/real.jpg"><a href="/p/real-id/product/"><h2>سشوار</h2><span>از ۱۰۰ تومان</span></a></div>`;
  const parsed = parseTorobProducts(
    card + card + '<a href="/p/no-price/"><h2>ناقص</h2></a>',
  );
  assert.deepEqual(parsed, [
    {
      id: "real-id",
      title: "سشوار",
      url: "https://torob.com/p/real-id/product/",
      image: "https://image.torob.com/real.jpg",
      priceText: "از ۱۰۰ تومان",
    },
  ]);
});

test("surface and indoor filters must match the same court, not two different courts", () => {
  assert.equal(
    matchesVenue(venues[0], "tennis", {
      ...base,
      surfaces: ["خاک رس"],
      covers: ["indoor"],
    }),
    false,
  );
  assert.equal(
    matchesVenue(venues[0], "tennis", {
      ...base,
      surfaces: ["هاردکورت"],
      covers: ["indoor"],
    }),
    true,
  );
});
test("each court has independent time, price and identity", async () => {
  const { courtSlotsFor } = await import("../src/lib/booking/catalog.ts");
  const courts = venues[0].courts.filter((c) => c.sport === "tennis");
  const first = courtSlotsFor(venues[0], "2026-12-01", "tennis", courts[0].id);
  const second = courtSlotsFor(venues[0], "2026-12-01", "tennis", courts[1].id);
  assert.notEqual(first[0].time, second[0].time);
  assert.equal(second[0].price - first[0].price, 100000);
  assert.notEqual(first[0].courtId, second[0].courtId);
  assert.deepEqual(
    courtSlotsFor(venues[0], "2026-12-01", "tennis", "unknown"),
    [],
  );
});
test("time filter contains the entire slot, and supports one exact session", async () => {
  const { matchesSlotWindow } = await import("../src/lib/booking/filters.ts");
  const slot = { time: "10:00", duration: 60, price: 1, available: true };
  assert.equal(matchesSlotWindow(slot, { start: 600, end: 660 }), true);
  assert.equal(matchesSlotWindow(slot, { start: 600, end: 630 }), false);
  assert.equal(matchesSlotWindow(slot, { start: 540, end: 600 }), false);
});

test("range endpoints follow the new day while an intentional interior limit is preserved", async () => {
  const { adaptRangeToDay, availabilitySummary } =
    await import("../src/lib/booking/filters.ts");
  assert.deepEqual(
    adaptRangeToDay([900, 1400], [900, 1800], [600, 1600]),
    [600, 1400],
  );
  assert.deepEqual(
    adaptRangeToDay([1100, 1100], [900, 1800], [600, 2000]),
    [1100, 1100],
  );
  assert.deepEqual(
    adaptRangeToDay([1100, 1800], [900, 1800], [600, 2000]),
    [1100, 2000],
  );
  assert.equal(adaptRangeToDay([900, 1800], [900, 1800], [600, 1600]), null);
  assert.equal(adaptRangeToDay([500, 700], [400, 1000], [900, 1800]), null);
  assert.deepEqual(
    adaptRangeToDay([540, 720], [540, 1320], [480, 1380]),
    [480, 720],
  );
  assert.deepEqual(
    availabilitySummary([
      { time: "09:00", duration: 60, available: true, price: 900 },
      { time: "18:00", duration: 90, available: true, price: 600 },
      { time: "20:00", duration: 60, available: false, price: 1 },
    ]),
    { count: 2, minimum: 600, from: 540, to: 1170 },
  );
});
