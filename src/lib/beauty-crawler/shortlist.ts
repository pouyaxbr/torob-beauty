import shortlist from "./shortlist.json" with { type: "json" };
import { categories, services, publicServicesFor, type Audience } from "../beauty/catalog.ts";
import type { BeautyVenue } from "../beauty/demo.ts";
import { compactSalonAddress } from "../beauty/address.ts";
import { validCoordinate } from "../booking/location.ts";
import { neighborhoodAt, tehranNeighborhoodLabel } from "../booking/neighborhoods.ts";

export function shortlistedBeautyVenues(): BeautyVenue[] {
  return Object.entries(shortlist).map(([id, row]) => {
    const priceList: Record<string, {price: number; minutes: number}> = "prices" in row ? row.prices : {};
    const address = "address" in row ? row.address : undefined;
    const audience = row.audience as Audience;
    const coordinate = validCoordinate(row.coordinate) ? row.coordinate : null;
    const categoryIds = categories.filter(category => row.categories.includes(category.label)).map(category => category.id);
    return {
      id: "shortlist-" + id,
      name: row.name,
      district: address ? compactSalonAddress(address, coordinate ? neighborhoodAt(coordinate) : undefined) : coordinate ? tehranNeighborhoodLabel(coordinate) : "محدوده نامشخص",
      fullAddress: address,
      coordinate,
      audiences: [audience],
      categories: categoryIds,
      connection: row.bookingUrl ? "external" : "contact",
      rating: row.rating,
      reviews: row.reviews,
      amenities: [],
      discount: 0,
      installments: false,
      instagram: row.instagram,
      source: {
        id,
        url: row.sourceUrl,
        priceUrl: "priceSource" in row ? row.priceSource : undefined,
        label: "فهرست منتخب ترب بیوتی",
        phone: row.phone,
        bookingUrl: row.bookingUrl,
        services: categoryIds.flatMap(category => publicServicesFor(audience, category))
          .filter(service => row.services.includes(service.label) ||
            services.some(original => original.id === service.id && row.services.includes(original.label)))
          .map(service => ({ serviceId: service.id, category: service.category, name: service.label, price: priceList[service.id]?.price ?? null, durationMinutes: priceList[service.id]?.minutes ?? null })),
      },
    };
  });
}
