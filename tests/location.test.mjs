import { test } from "node:test";
import assert from "node:assert/strict";
import {
  suggestRegions,
  matchesRegions,
  validCoordinate,
  shortAddress,
} from "../src/lib/booking/location.ts";
import { matchesVenue } from "../src/lib/booking/filters.ts";
import { venues } from "../src/lib/booking/catalog.ts";
import { neighborhoodAt, containsPolygon } from "../src/lib/booking/neighborhoods.ts";
test("location tags can overlap and either region finds the same venue", () => {
  const coordinate = [35.774, 51.467];
  const regions = suggestRegions(coordinate);
  assert.deepEqual(regions, ["center", "north", "east"]);
  const venue = { ...venues[0], coordinate, regions: ["north", "east"], region: "north" };
  const filters = {
    regions: ["east"],
    surfaces: [],
    covers: [],
    amenities: [],
    extras: [],
  };
  assert.equal(matchesVenue(venue, "tennis", filters), true);
  assert.equal(matchesVenue(venue, "tennis", { ...filters, regions: ["center"] }), true);
  assert.equal(
    matchesVenue(venue, "tennis", { ...filters, regions: ["south"] }),
    false,
  );
  assert.equal(validCoordinate([35.809, 51.492]), true);
  assert.equal(validCoordinate([0, 0]), false);
  assert.equal(validCoordinate([35.809, "51.492"]), false);
  assert.equal(
    shortAddress({
      city: "تهران",
      district: "آجودانیه",
      street: "خیابان سپند",
      country: "ایران",
      postcode: "12345",
    }),
    "تهران، محدوده آجودانیه، خیابان سپند",
  );
});

test("missing neighborhood is not invented from an administrative district", () => {
  assert.equal(
    shortAddress({ district: "ناحیه ۵", name: "ابرار", osm_key: "highway" }),
    "تهران، ابرار",
  );
});

test("coordinates resolve across Tehran, including a street at the Kashanak boundary", () => {
  assert.equal(neighborhoodAt([35.813446, 51.484852]), "کاشانک");
  assert.equal(neighborhoodAt([35.809, 51.492]), "دارآباد");
  assert.equal(neighborhoodAt([35.792, 51.463]), "رستم آباد- اختیاریه");
  assert.equal(neighborhoodAt([35.7, 51.4]), "فلسطین-انقلاب");
  assert.equal(neighborhoodAt([35.66, 51.4]), "راه آهن");
  assert.equal(neighborhoodAt([0, 0]), undefined);
  assert.equal(neighborhoodAt([35.89, 51.1]), undefined);
  assert.equal(shortAddress({ locality: "ناحیه ۵", name: "ابرار", osm_key: "highway" },
    neighborhoodAt([35.813446, 51.484852])), "تهران، محدوده کاشانک، ابرار");
});

test("polygon membership respects holes and borders, without swapping lat/lng", () => {
  const polygon = [[[51, 35], [52, 35], [52, 36], [51, 36], [51, 35]],
    [[51.2, 35.2], [51.4, 35.2], [51.4, 35.4], [51.2, 35.4], [51.2, 35.2]]];
  assert.equal(containsPolygon([51.1, 35.1], polygon), true);
  assert.equal(containsPolygon([51.3, 35.3], polygon), false);
  assert.equal(containsPolygon([51, 35.5], polygon), true);
  assert.equal(containsPolygon([35.1, 51.1], polygon), false);
});

test("Tehran's inclusive center bounds overlap all four directions", () => {
  assert.deepEqual(suggestRegions([35.785, 51.480]), ["center", "north", "east"]);
  assert.deepEqual(suggestRegions([35.660, 51.360]), ["center", "south", "west"]);
  assert.deepEqual(suggestRegions([35.785001, 51.480]), ["north", "east"]);
  assert.deepEqual(suggestRegions([35.660, 51.359999]), ["south", "west"]);
  assert.deepEqual(suggestRegions([35.713, 51.38]), ["center", "west"]);
  assert.deepEqual(suggestRegions([35.719, 51.42]), ["center"]);
  assert.equal(matchesRegions(null, []), true);
  assert.equal(matchesRegions(null, ["center"]), false);
});
