import type { BeautyVenue } from "../beauty/demo.ts";
import { tehranNeighborhoodLabel } from "../booking/neighborhoods.ts";
import type { MergedSalon } from "./model.ts";
import { sourceLabels } from "./model.ts";
import { canonicalSalonName, mapService, masterAmenities, mergeSalons, telephone } from "./normalize.ts";

const day = 24 * 3600000;

export function beautySourceVenues(salons: MergedSalon[], now = Date.now()): BeautyVenue[] {
  return salons.flatMap(salon => {
    const name = canonicalSalonName(salon.name);
    const phone = telephone(salon.phone);
    const bookingUrl = salon.bookingUrl?.startsWith("https://") ? salon.bookingUrl : null;
    if (!name || (!phone && !bookingUrl) || !salon.publishable ||
        !mergeSalons([salon])[0].publishable || !(now - Date.parse(salon.evidence.observedAt) < 7 * day)) return [];

    const coordinate = salon.coordinatePrecision === "point" ? salon.coordinate : null;
    return [{
      id: "source-" + salon.id,
      name,
      district: tehranNeighborhoodLabel(coordinate),
      coordinate,
      audiences: salon.audiences,
      categories: salon.categories,
      connection: bookingUrl ? "external" : "contact",
      rating: salon.rating?.count ? salon.rating.value : 0,
      reviews: salon.rating?.count || 0,
      amenities: masterAmenities(salon.amenities).amenities,
      discount: 0,
      installments: false,
      instagram: salon.instagram,
      source: {
        id: salon.id,
        url: salon.evidence.url,
        label: sourceLabels[salon.evidence.source],
        observedAt: salon.evidence.observedAt,
        phone,
        bookingUrl,
        services: salon.services.map(service => {
          const mapped = mapService(service.name);
          const nailPackage = mapped.serviceId === "gel-manicure" || mapped.serviceId === "gel-pedicure";
          const packageConfirmed = !nailPackage || (mapped.serviceId === "gel-manicure"
            ? /مانیکور/.test(service.name) : /پدیکور/.test(service.name));
          return {
            ...service,
            serviceId: mapped.serviceId,
            category: mapped.category ?? service.category,
            price: packageConfirmed && now - Date.parse(service.evidence.observedAt) < day ? service.price : null,
          };
        }),
        attribution: salon.attribution,
      },
    }];
  });
}
