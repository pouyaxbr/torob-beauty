import { nailAppointmentSlots } from "./appointments.ts";
import { nailExtraPrice, type NailExtraLine, type NailExtraRequest } from "./nail-extras.ts";
import { offerSubtotal } from "../booking/discounts.ts";
import type {DemoInventory} from "../booking/demo-inventory.ts";
import {publicManagedSlots} from "../booking/demo-inventory.ts";
import {beautyVenue,beautyResource} from "./appointments.ts";
import type {Venue} from "../booking/catalog.ts";
import {
  publicServicesFor,
  type Audience,
  type BeautyCategory,
  type BeautySelection,
} from "./catalog.ts";
export type ExternalAddon = { category: BeautyCategory; name: string; price: number | null };
export type ExternalAppointment = { date: string; time: string; duration: number; price: number | null; serviceId: string };

export type BeautyVenue = {
  live?:{inventory:DemoInventory;venue:Venue};
  source?:{id:string;url:string;label:string;observedAt?:string;profileObservedAt?:string;phone:string|null;bookingUrl:string|null;priceUrl?:string;appointments?:ExternalAppointment[];addons?:string[];serviceAddons?:ExternalAddon[];coverage?:{serviceId:string;dates:string[]};services:(Pick<import("../beauty-crawler/model.ts").ObservedService,"serviceId"|"name"|"category"|"price"|"durationMinutes"> & {priceObservedAt?:string})[];attribution?:string|null};
  id: string;
  name: string;
  district: string;
  fullAddress?: string;
  coordinate: [number, number]|null;
  audiences: Audience[];
  categories: BeautyCategory[];
  connection: "mixin" | "external" | "contact";
  rating: number;
  reviews: number;
  amenities: string[];
  discount: number;
  installments: boolean;
  instagram: string | null;
};
// Fictional salons and approximate coordinates for UI review. No source claims or live inventory.
export const beautyVenues: BeautyVenue[] = [
  {
    id: "b-ava",
    name: "سالن زیبایی آوا",
    district: "سعادت آباد، بلوار سرو",
    coordinate: [35.782, 51.371],
    audiences: ["women"],
    categories: ["hair", "nails", "makeup", "lashes", "skin"],
    connection: "mixin",
    rating: 4.5,
    reviews: 2,
    amenities: ["پارکینگ", "فضای خصوصی", "دسترسی با آسانسور"],
    discount: 20,
    installments: true,
    instagram: "https://www.instagram.com/instagram/", // Preview link; replace with the salon profile.
  },
  {
    id: "b-rosha",
    name: "خانه زیبایی روشا",
    district: "نیاوران، خیابان باهنر",
    coordinate: [35.812, 51.464],
    audiences: ["women"],
    categories: ["hair", "nails", "makeup", "lashes", "skin"],
    connection: "external",
    rating: 4.5,
    reviews: 2,
    amenities: ["دسترسی ویلچر", "نزدیک مترو"],
    discount: 0,
    installments: false,
    instagram: null,
  },
  {
    id: "b-mah",
    name: "استودیو زیبایی ماه",
    district: "نارمک، میدان هفت حوض",
    coordinate: [35.733, 51.492],
    audiences: ["women"],
    categories: ["hair", "nails", "makeup", "lashes", "skin"],
    connection: "contact",
    rating: 0,
    reviews: 0,
    amenities: ["نزدیک مترو", "فضای خصوصی"],
    discount: 0,
    installments: false,
    instagram: null,
  },
  {
    id: "b-diba",
    name: "سالن زیبایی دیبا",
    district: "یوسف آباد، خیابان اسدآبادی",
    coordinate: [35.738, 51.407],
    audiences: ["women"],
    categories: ["hair", "nails", "makeup", "lashes", "skin"],
    connection: "mixin",
    rating: 4.5,
    reviews: 2,
    amenities: ["دسترسی با آسانسور", "فضای خصوصی"],
    discount: 10,
    installments: false,
    instagram: null,
  },
  {
    id: "b-rad",
    name: "پیرایش راد",
    district: "شهرک غرب، بلوار دادمان",
    coordinate: [35.768, 51.363],
    audiences: ["men"],
    categories: ["hair", "nails", "makeup", "lashes", "skin"],
    connection: "mixin",
    rating: 4.5,
    reviews: 2,
    amenities: ["پارکینگ", "دسترسی ویلچر"],
    discount: 20,
    installments: true,
    instagram: null,
  },
  {
    id: "b-arth",
    name: "پیرایش آرت",
    district: "پاسداران، خیابان گلستان",
    coordinate: [35.767, 51.462],
    audiences: ["men"],
    categories: ["hair", "nails", "makeup", "lashes", "skin"],
    connection: "external",
    rating: 4.5,
    reviews: 2,
    amenities: ["دسترسی ویلچر", "نزدیک مترو"],
    discount: 0,
    installments: false,
    instagram: null,
  },
  {
    id: "b-nik",
    name: "پیرایش نیک",
    district: "تهرانپارس، فلکه اول",
    coordinate: [35.731, 51.527],
    audiences: ["men"],
    categories: ["hair", "nails", "makeup", "lashes", "skin"],
    connection: "contact",
    rating: 0,
    reviews: 0,
    amenities: ["نزدیک مترو"],
    discount: 0,
    installments: false,
    instagram: null,
  },
  {
    id: "b-mano",
    name: "استودیو پیرایش مانو",
    district: "ولیعصر، حوالی پارک ساعی",
    coordinate: [35.735, 51.411],
    audiences: ["men"],
    categories: ["hair", "nails", "makeup", "lashes", "skin"],
    connection: "mixin",
    rating: 4.5,
    reviews: 2,
    amenities: ["دسترسی با آسانسور", "نزدیک مترو"],
    discount: 10,
    installments: false,
    instagram: null,
  },
];
const specs: Record<string, [number, number]> = {
  haircut: [45, 450000],
  beard: [30, 200000],
  color: [120, 1800000],
  blowdry: [45, 500000],
  updo: [90, 1600000],
  "gel-manicure": [60, 600000],
  "gel-pedicure": [75, 750000],
  manicure: [45, 350000],
  pedicure: [60, 500000],
  "nail-extension": [120, 1200000],
  "nail-refill": [90, 800000],
  "gel-polish": [60, 600000],
  "gel-polish-hands": [60, 600000],
  "gel-polish-feet": [45, 450000],
  makeup: [90, 1800000],
  bridal: [180, 6500000],
  groom: [90, 1500000],
  brow: [30, 180000],
  "lash-lift": [60, 750000],
  "lash-extension": [120, 1400000],
  "brow-lift": [45, 650000],
  "skin-care": [75, 950000],
};
export function venueServices(venue: BeautyVenue, selection: BeautySelection) {
  return publicServicesFor(selection.audience, selection.category)
    .filter((s) => venue.categories.includes(s.category) && (!venue.live || (venue.live.venue.beauty!.serviceIds.includes(s.id)&&!venue.live.venue.beauty!.disabledServiceIds.includes(s.id))) && (!venue.source || venue.source.services.some(v=>v.serviceId===s.id)))
    .filter((s) => venue.live || venue.source || Boolean(specs[s.id]))
    .map((s) => {
      if (venue.source) {
        const observed = venue.source.services.filter(item => item.serviceId === s.id);
        const now = Date.now();
        const prices = observed.flatMap(item => {
          const age = now - Date.parse(item.priceObservedAt ?? "");
          return item.price !== null && (!item.priceObservedAt || (age >= 0 && age < 86400000)) ? [item.price] : [];
        });
        const durations = observed.flatMap(item => item.durationMinutes !== null ? [item.durationMinutes] : []);
        return { ...s, price: prices.length ? Math.min(...prices) : 0, duration: durations.length ? Math.min(...durations) : 0 };
      }
      if(venue.live){const setup=venue.live.venue.beauty!;if(setup.scheduleMode){const offers=(setup.offerings||[]).filter(o=>o.serviceId===s.id&&setup.staff.some(p=>p.id===o.staffId&&p.active));return {...s,duration:offers.length?Math.min(...offers.map(o=>o.duration)):0,price:offers.length?Math.min(...offers.flatMap(o=>[o.price,...(o.priceRules||[]).map(r=>r.price)])):0};}const rows=venue.live.venue.beauty!.calendars.filter(c=>c.serviceIds.includes(s.id)).flatMap(c=>c.rows),prices=rows.flatMap(r=>r.days.map(d=>r.dayPrices?.[String(d)] ?? r.price));return {...s,duration:rows.length?Math.min(...rows.map(r=>Number(r.end.slice(0,2))*60+Number(r.end.slice(3))-Number(r.start.slice(0,2))*60-Number(r.start.slice(3)))):0,price:prices.length?Math.min(...prices):0};}
      return ({
      ...s,
      duration: specs[s.id][0],
      price:
        Math.round(
          (specs[s.id][1] *
            (1 +
              (beautyVenues.findIndex((v) => v.id === venue.id) % 4) * 0.12)) /
            10000,
        ) * 10000,
    });});
}
export type BeautySlot = {
  id: string;
  serviceId: string;
  resourceId?:string;
  providerId?:string;
  nailExtras?: NailExtraRequest[];
  extraLines?: NailExtraLine[];
  time: string;
  end: string;
  duration: number;
  originalPrice: number;
  price: number;
  priceUnavailable?: true;
  provider: string;
  available: boolean;
  state: "free" | "reserved" | "closed" | "expired";
};
export const beautyAmenities = [
  "پارکینگ",
  "نزدیک مترو",
  "دسترسی با آسانسور",
  "دسترسی ویلچر",
  "فضای خصوصی",
];
export function venueProviders(venue: BeautyVenue,serviceId?:string|null) {
  if(venue.source)return [];
  if(venue.live)return venue.live.venue.beauty!.staff.filter(s=>s.active && (!serviceId || (venue.live!.venue.beauty!.scheduleMode ? venue.live!.venue.beauty!.offerings?.some(o=>o.staffId===s.id&&o.serviceId===serviceId) : venue.live!.venue.beauty!.calendars.some(c=>c.staffIds.includes(s.id)&&c.serviceIds.includes(serviceId))))).map(s=>s.id);
  return venue.audiences.includes("women")
    ? ["نگار احمدی", "سارا کریمی"]
    : ["علی احمدی", "رضا کریمی"];
}
const referralFreshnessMs = 60 * 60 * 1000;

function freshReferral(source: BeautyVenue["source"], now: number) {
  const age = now - Date.parse(source?.observedAt ?? "");
  return age >= 0 && age < referralFreshnessMs;
}

export function referralDayKnown(venue: BeautyVenue, date: string, serviceIds: string[], now = Date.now()) {
  const coverage = venue.source?.coverage;
  const offered = (venue.source?.services ?? []).filter(service => service.serviceId && serviceIds.includes(service.serviceId));
  return venue.connection === "external" && freshReferral(venue.source, now) && !!coverage &&
    coverage.dates.includes(date) && offered.length > 0 &&
    offered.every(service => service.serviceId === coverage.serviceId);
}

export function allDemoSlots(
  venue: BeautyVenue,
  selection: BeautySelection,
  date = selection.date,
  now = Date.now(),
  nailExtras?: NailExtraRequest[],
): BeautySlot[] {
  if (venue.connection === "contact") return [];
  if (venue.source) {
    if (!freshReferral(venue.source, now)) return [];
    const services = new Set(venueServices(venue, selection).map(service => service.id));
    return (venue.source.appointments ?? []).flatMap(slot => {
      if (slot.date !== date || !services.has(slot.serviceId) ||
          selection.serviceId && selection.serviceId !== slot.serviceId ||
          new Date(`${date}T${slot.time}:00+03:30`).getTime() <= now) return [];
      const [hour, minute] = slot.time.split(":").map(Number);
      const endMinute = hour * 60 + minute + slot.duration;
      const end = [Math.floor(endMinute / 60), endMinute % 60].map(value => String(value).padStart(2, "0")).join(":");
      return [{ id: `${venue.id}-${date}-${slot.serviceId}-${slot.time}`, serviceId: slot.serviceId,
        time: slot.time, end, duration: slot.duration, price: slot.price ?? 0, originalPrice: slot.price ?? 0,
        ...(slot.price == null ? { priceUnavailable: true as const } : {}),
        provider: "", available: true, state: "free" }];
    });
  }
  if (!selection.serviceId)
    return venueServices(venue, selection).flatMap((s) =>
      allDemoSlots(venue, { ...selection, serviceId: s.id }, date, now),
    );
  const service = venueServices(venue, selection).find(
    (s) => s.id === selection.serviceId,
  );
  if (!service) return [];
  if(venue.live){
    const adapted=beautyVenue(venue.live.venue,venue.live.inventory);
    const clock=(n:number)=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
    return adapted.courts.filter(c=>c.active!==false && beautyResource(c.id)?.serviceId===service.id).flatMap(c=>{
      const selected = nailExtras?.length ? nailAppointmentSlots(venue.live!.inventory, adapted, date, c.id, nailExtras) : null;
      const slots = selected?.slots ?? publicManagedSlots(venue.live!.inventory, adapted, date, c.sport, c.id);
      const extras = selected?.extras ?? [];
      return slots.map(slot=>{
        const staffId=beautyResource(c.id)!.staffId,provider=venue.live!.venue.beauty!.staff.find(s=>s.id===staffId)!.name;
        const state=slot.expired?'expired':slot.busy||slot.state==='reserved'?'reserved':slot.state==='closed'?'closed':'free';
        return {
          id:`${venue.id}-${c.id}-${date}-${slot.time}`,resourceId:c.id,providerId:staffId,provider,serviceId:service.id,
          time:slot.time,end:clock(Number(slot.time.slice(0,2))*60+Number(slot.time.slice(3))+slot.duration),duration:slot.duration,
          originalPrice:slot.price+nailExtraPrice(extras),price:offerSubtotal(adapted,slot.price,extras),
          available:slot.available,state,nailExtras,extraLines:extras,
        } satisfies BeautySlot;
      });
    });
  }
  const seed =
    Number(date.replaceAll("-", "")) +
    beautyVenues.findIndex((v) => v.id === venue.id);
  const clock = (n: number) =>
    `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;
  return venueProviders(venue).flatMap((provider, p) => {
    const result: BeautySlot[] = [];
    for (
      let m = 600, i = 0;
      m + service.duration <= 1260;
      m += service.duration, i++
    ) {
      const expired = new Date(`${date}T${clock(m)}:00+03:30`).getTime() <= now;
      const state = expired
        ? "expired"
        : (seed + i + p) % 5 === 0
          ? "reserved"
          : (seed + i + p) % 7 === 0
            ? "closed"
            : "free";
      result.push({
        id: `${venue.id}-${service.id}-${date}-${p}-${m}`,
        serviceId: service.id,
        time: clock(m),
        end: clock(m + service.duration),
        duration: service.duration,
        originalPrice: service.price,
        price: Math.round(service.price * (1 - venue.discount / 100)),
        provider,
        available: state === "free",
        state,
      });
    }
    return result;
  });
}
export function demoSlots(
  venue: BeautyVenue,
  selection: BeautySelection,
  date = selection.date,
  now = Date.now(),
) {
  return allDemoSlots(venue, selection, date, now).filter(
    (slot) => slot.available,
  );
}
export function candidates(selection: BeautySelection, venues:BeautyVenue[]=beautyVenues) {
  return venues.filter(
    (v) =>
      publicServicesFor(selection.audience, selection.category).length > 0 &&
      selection.audience &&
      v.audiences.includes(selection.audience) &&
      selection.category &&
      v.categories.includes(selection.category),
  );
}
export function pricedBeautySlots(slots: BeautySlot[]) {
  return slots.flatMap(slot => slot.priceUnavailable ? [] : [slot.price]);
}
export function daySummary(
  selection: BeautySelection,
  date: string,
  venue?: BeautyVenue,
  provider?: string,
  venues?:BeautyVenue[],
  nailExtras?: NailExtraRequest[],
) {
  const slots = (venue ? [venue] : candidates(selection,venues))
    .flatMap((v) => nailExtras?.length ? allDemoSlots(v, selection, date, Date.now(), nailExtras).filter(slot => slot.available) : demoSlots(v, selection, date))
    .filter((s) => !provider || (s.providerId || s.provider) === provider);
  const minutes = (s: string) =>
    Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  const prices = pricedBeautySlots(slots);
  return {
    ready: true,
    count: slots.length,
    minimum: prices.length ? Math.min(...prices) : null,
    from: slots.length ? Math.min(...slots.map((s) => minutes(s.time))) : null,
    to: slots.length ? Math.max(...slots.map((s) => minutes(s.end))) : null,
  };
}

export function providerLabel(venue:BeautyVenue,id:string){return venue.live?.venue.beauty?.staff.find(s=>s.id===id)?.name || id;}
