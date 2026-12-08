import shortlist from "./shortlist.json" with { type: "json" };
import { categories, services, type Audience } from "../beauty/catalog.ts";
import type { BeautyVenue } from "../beauty/demo.ts";
import { validCoordinate } from "../sport/location.ts";
import { tehranNeighborhoodLabel } from "../sport/neighborhoods.ts";

export function shortlistedBeautyVenues(): BeautyVenue[] {
  return Object.entries(shortlist).map(([id, row]) => {
    const audience = row.audience as Audience;
    const coordinate = validCoordinate(row.coordinate) ? row.coordinate : null;
    const categoryIds = categories.filter(category => row.categories.includes(category.label)).map(category => category.id);
    return {
      id: "shortlist-" + id,
      name: row.name,
      district: coordinate ? tehranNeighborhoodLabel(coordinate) : "محدوده نامشخص",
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
        label: "فهرست منتخب ترب بیوتی",
        phone: row.phone,
        bookingUrl: row.bookingUrl,
        services: services.filter(service => service.audiences.includes(audience) && categoryIds.includes(service.category) && row.services.includes(service.label))
          .map(service => ({ serviceId: service.id, category: service.category, name: service.label, price: null, durationMinutes: null })),
      },
    };
  });
}
