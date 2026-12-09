import {hasTorobOffer} from "./discounts.ts";
import type { DemoInventory } from "./demo-inventory.ts";
import type { InventorySnapshot } from "./inventory-actions.ts";
export const reservationPlan = {
  quarterly: 1999000,
  annualBeforeDiscount: 7899000,
  annual: 5399000,
  trialDays: 7,
  connectionBonusDays: 30,
  commission: 0,
};
export const sportsOptions = [
  { id: "tennis", label: "تنیس" },
  { id: "padel", label: "پدل" },
] as const;
export const facilityOptions = [
  "پارکینگ",
  "رختکن",
  "دوش",
  "کمد",
  "نور شب",
  "کافی شاپ",
  "فروشگاه تجهیزات",
  "وای فای",
  "سرویس بهداشتی",
  "آب آشامیدنی",
  "فضای انتظار",
  "دسترسی ویلچر",
  "اجاره راکت",
  "سبد توپ",
  "توپ جمع کن",
];
export const serviceCatalog = [
  { name: "اجاره راکت", unit: "each" as const },
  { name: "سبد توپ", unit: "session" as const },
  { name: "توپ جمع کن", unit: "session" as const },
];
export type BookingService = {
  capacity?: number;
  id: string;
  name: string;
  price: number;
  unit: "each" | "session";
  enabled: boolean;
  courtIds?: string[];
};
export type MixinAccount = {
  id: string;
  email: string;
  name: string;
  phone?: string;
  venueId: string | null;
  trialEndsAt: string;
  createdAt: string;
};
export function serviceAvailable(service: BookingService) {
  return service.enabled && (service.name === "توپ جمع کن" || service.capacity === undefined || service.capacity > 0);
}
export function scopedInventory(
  snapshot: InventorySnapshot,
  venueId?: string,
  administrator = false,
  ownerView = false,
): InventorySnapshot {
  const venues = snapshot.data.venues.filter(
    (v) =>
      administrator ||
      (venueId
        ? v.id === venueId
        : v.published !== false &&
          (!v.siteSlug || v.torobStatus === "connected")),
  );
  const visibleVenues = administrator || ownerView ? venues : venues.map(v => {
    const services = v.services?.filter(serviceAvailable);
    const {discounts,torobOffer,...publicVenue}=v;
    return {...publicVenue,...(hasTorobOffer(v)?{torobOffer}:{}),courts:v.courts.filter(c=>c.active !== false),services,
      ...(v.siteSlug && services ? {extras:services.map(s=>s.name),rental:services.some(s=>s.name==="اجاره راکت"),amenities:v.amenities.filter(name=>!serviceCatalog.some(s=>s.name===name)||services.some(s=>s.name===name))} : {})};
  });
  const ids = new Set(venues.map((v) => v.id));
  const { orderSequence, archivedOrders, ...visibleData } = snapshot.data;
  const data: DemoInventory = {
    ...visibleData,
    serverNow:Date.now(),
    venues: visibleVenues,
    ...(administrator || ownerView
      ? {
          archivedOrders: (archivedOrders ?? []).filter((o) =>
            ids.has(o.venueId),
          ),
        }
      : {}),
    schedules: Object.fromEntries(
      Object.entries(snapshot.data.schedules)
        .filter(([key]) => ids.has(key.split("/")[0]))
        .map(([key, slots]) => [
          key,
          administrator || ownerView
            ? slots
            : slots.map(
                ({
                  visitorId,
                  discount,
                  customer,
                  payment,
                  extras,
                  createdAt,
                  orderNumber,
                  internalNote,
                  orderStatus,
                  ...slot
                }) => slot,
              ),
        ]),
    ),
  };
  return { revision: snapshot.revision, data };
}

// Rewards retain their first expiry. Disconnecting removes them, never pauses their clock.
export function trialPeriod(account: Pick<MixinAccount,"createdAt"|"trialEndsAt">, venue: {torobStatus?:string;connectionTrialGrantedAt?:string;torobOffer?: {bonusEndsAt:string;bonusDays:number;activatedAt?:string;active?:boolean};subscription?:{plan:"quarterly"|"annual";startsAt:string;endsAt:string}}, now=Date.now()) {
 const day=86400000;
 if(venue.subscription){
  const {startsAt,endsAt}=venue.subscription,end=Date.parse(endsAt),start=Date.parse(startsAt);
  return {endsAt:end,remaining:Math.max(0,Math.ceil((end-now)/day)),totalDays:Math.max(1,Math.ceil((end-start)/day))};
 }
 const originalEnd=Date.parse(account.trialEndsAt),created=Date.parse(account.createdAt);
 const granted=Date.parse(venue.connectionTrialGrantedAt || "") || 0;
 const connected=venue.torobStatus===undefined ? !!granted : venue.torobStatus==="connected";
 const baseEnd=granted ? Math.max(originalEnd,granted)+reservationPlan.connectionBonusDays*day : originalEnd;
 // Even a late activation keeps this anchor when its reward is removed or changed.
 const offer=venue.torobOffer,offerAnchor=offer ? Date.parse(offer.bonusEndsAt)-offer.bonusDays*day : 0;
 const origin=Math.max(originalEnd,granted,offerAnchor ? offerAnchor-reservationPlan.connectionBonusDays*day : 0);
 const connectionDays=connected&&granted ? reservationPlan.connectionBonusDays : 0;
 const offerDays=connected&&offer&&offer.active!==false ? offer.bonusDays : 0;
 const endsAt=origin+(connectionDays+offerDays)*day;
 const baseDays=granted>=originalEnd ? 0 : Math.max(reservationPlan.trialDays,Math.round((originalEnd-created)/day));
 const totalDays=Math.max(1,baseDays+connectionDays+offerDays);
 return {endsAt,remaining:Math.max(0,Math.ceil((endsAt-now)/day)),totalDays};
}
