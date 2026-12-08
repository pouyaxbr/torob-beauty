import { load, type CheerioAPI } from "cheerio";
import { robotsAllowed } from "../crawler/runner.ts";
import { compactSalonAddress } from "../beauty/address.ts";
import { services as serviceCatalog, publicServicesFor, type Audience } from "../beauty/catalog.ts";
import type { BeautyVenue, ExternalAppointment } from "../beauty/demo.ts";
import { validDate } from "../sport/club-calendar.ts";
import { validCoordinate } from "../sport/location.ts";
import { neighborhoodAt } from "../sport/neighborhoods.ts";
import { mapService, masterAmenities, money, normalized } from "./normalize.ts";
import { structuredSalonOffers } from "./parse.ts";
import { shortlistedBeautyVenues } from "./shortlist.ts";

export const referralPages = {
  doctorcut: "https://nobatgir.com/doctorcut",
  farimah: "https://farimaahsalon.ir/price-list/",
  goodiflow: "https://masoudgoodi.com/fa/booking",
  nourzha: "https://nourzha.com/",
  "kati-jafari": "https://www.katibeauty.com/",
  loooi: "https://loooi.ir/",
} as const;

export type ReferralId = keyof typeof referralPages;
type Observed = NonNullable<BeautyVenue["source"]>["services"][number];
export type ReferralObservation = { services: Observed[]; appointments: ExternalAppointment[]; amenities: string[]; addons?: string[]; address?: string; coverage?: { serviceId: string; dates: string[] } };

const currencyPattern = /([\d٬,]+)(?:\s*تا\s*[\d٬,]+)?\s*(تومان|ریال)/;
function duration(text: string) {
  const hours = normalized(text).match(/(\d+)\s*ساعت/)?.[1];
  const minutes = normalized(text).match(/(\d+)\s*دقیقه/)?.[1];
  return 60 * Number(hours || 0) + Number(minutes || 0) || null;
}

function master(name: string, audience: Audience, price: number | null, minutes: number | null): Observed | null {
  const label = normalized(name);
  const mapped = mapService(label);
  const known = /^(اصلاح (سر|مو) و (صورت|ریش)|اصلاح کامل)/.test(label) ? "full-grooming"
    : /^اصلاح صورت/.test(label) ? "beard"
    : /فشیال/.test(label) ? "skin-care"
    : audience === "men" && mapped.serviceId === "blowdry" ? "hair-styling" : mapped.serviceId;
  const category = known === "full-grooming" || known === "beard" ? "hair"
    : known === "skin-care" ? "skin" : mapped.category;
  const service = publicServicesFor(audience, category).find(candidate => candidate.id === known);
  if (!service) return null;
  // A standalone gel or treatment does not establish a bundled price.
  const unconfirmedPackage = service.id === "gel-manicure" && !/مانیکور/.test(label)
    || service.id === "gel-pedicure" && !/پدیکور/.test(label);
  return { serviceId: service.id, category: service.category, name: service.label,
    price: unconfirmedPackage ? null : price, durationMinutes: unconfirmedPackage ? null : minutes };
}

const livewireServiceSelector = "button[wire\\:key^='service-'][wire\\:click^='selectService(']";

function livewireOffers(html: string, audience: Audience) {
  const $ = load(html);
  return $(livewireServiceSelector).toArray().flatMap(element => {
    const button = $(element);
    const parts = button.children("span");
    const match = normalized(parts.last().text()).match(currencyPattern);
    const service = master(parts.first().children().first().text(), audience,
      match ? money(match[1], match[2]) : null, duration(parts.first().text()));
    return service ? [service] : [];
  });
}

type SourceDay = { date: string; appointments: ExternalAppointment[]; addons: string[] };

function goodiflowDays($: CheerioAPI): SourceDay[] {
  const stream = $("script").toArray().flatMap(script => {
    const encoded = $(script).text().trim().match(/^self\.__next_f\.push\((.*)\)$/s)?.[1];
    if (!encoded) return [];
    try {
      const pair = JSON.parse(encoded);
      return pair[0] === 1 && typeof pair[1] === "string" ? [pair[1]] : [];
    } catch { return []; }
  }).join("");
  for (const line of stream.split("\n")) {
    if (!line.includes('"days"') || !line.includes('"slots"')) continue;
    try {
      const row = JSON.parse(line.slice(line.indexOf(":") + 1));
      const visit = (node: unknown): SourceDay[] => {
        if (!node || typeof node !== "object") return [];
        const record = node as Record<string, unknown>;
        if (Array.isArray(record.days)) {
          return record.days.flatMap(day => {
            if (!validDate(day?.date) || typeof day.closed !== "boolean" || !Array.isArray(day.slots)) return [];
            const slots = day.slots as {available?:boolean;startMinute:number;durationMinutes:number;haircutPriceToman?:unknown;addons?:unknown}[];
            if (slots.some(slot => typeof slot?.available !== "boolean")) return [];
            if (day.closed) return [{ date: day.date, appointments: [], addons: [] }];
            const appointments: ExternalAppointment[] = slots.flatMap(slot => {
              const {startMinute, durationMinutes} = slot;
              const price = money(slot.haircutPriceToman, "IRT");
              if (slot.available !== true || !Number.isInteger(startMinute) ||
                  !Number.isInteger(durationMinutes) || startMinute < 0 || durationMinutes < 5 ||
                  startMinute + durationMinutes >= 1440) return [];
              const time = [Math.floor(startMinute / 60), startMinute % 60].map(n => String(n).padStart(2, "0")).join(":");
              return [{ date: day.date, time, duration: durationMinutes, price, serviceId: "haircut" }];
            });
            if (appointments.length !== slots.filter(slot => slot.available).length) return [];
            const addons = slots.flatMap(slot => Array.isArray(slot.addons) ? slot.addons.flatMap(addon => {
              const title = typeof addon?.title === "string" ? normalized(addon.title) : "";
              return title.length > 0 && title.length <= 80 ? [title] : [];
            }) : []);
            return [{ date: day.date, appointments, addons }];
          });
        }
        return Object.values(record).flatMap(visit);
      };
      return visit(row);
    } catch { continue; }
  }
  return [];
}

export function parseReferralPage(id: ReferralId, html: string, audience: Audience): ReferralObservation {
  const $ = load(html);
  const explicitAmenities = $("[itemprop=amenityFeature] [itemprop=name], [data-amenity], .salon-amenities li").map((_, el) =>
    $(el).attr("content") || $(el).attr("data-amenity") || $(el).text()).get();
  const amenities = masterAmenities(explicitAmenities).amenities;
  const services = new Map<string, Observed>();
  function addService(service: Observed | null) {
    if (!service?.serviceId) return;
    const previous = services.get(service.serviceId);
    if (!previous || service.price !== null && (previous.price === null || service.price < previous.price)) services.set(service.serviceId, service);
  }
  function add(name: string, pricing = "", timing = "", category?: Observed["category"]) {
    const match = normalized(pricing).match(currencyPattern);
    const service = master(name, audience, match ? money(match[1], match[2]) : null, duration(timing));
    if (category && service?.category !== category) return;
    addService(service);
  }
  const offers = livewireOffers(html, audience);
  if (offers.length) {
    for (const service of offers) addService(service);
  } else if (id === "farimah") {
    const sections: Record<string, Observed["category"]> = {
      "مانیکور":"nails", "پدیکور":"nails", "ناخن کاشت":"nails", "مو":"hair", "درمان مو":"hair",
      "مژه و ابرو":"lashes", "اکستنشن":"lashes", "آرایش":"makeup", "پوست":"skin",
    };
    let section: Observed["category"] | undefined;
    $("h3, .work-name").each((_, el) => {
      const node = $(el);
      const name = normalized(node.text());
      if (node.is("h3")) { section = sections[name]; return; }
      if (!section || /مژه موقت/.test(name)) return;
      const line = node.parent().parent();
      const wholeService = !/شاخه|تک ناخن|هر انگشت|دانه/.test(name);
      add(name, wholeService ? line.find(".price-box").text() : "", line.find(".work-time").text(), section);
    });
  } else if (id === "nourzha") {
    $(".menu-item-object-page > a").each((_, el) => add($(el).text()));
  } else if (id === "kati-jafari") {
    $(".swiper-slide .info p").each((_, el) => add($(el).text()));
    const menu = $("section").filter((_, el) => $(el).find("h4").toArray().some(h => normalized($(h).text()) === "لیست خدمات")).first();
    menu.find("a").filter((_, el) => normalized($(el).text()) === "شینیون").each((_, el) => add($(el).text()));
    if (/پاکسازی و مراقبت پوست/.test(normalized($("footer").text()))) add("پاکسازی پوست");
  }
  const footer = normalized($("footer").text());
  const address = id === "nourzha" ? footer.match(/(?:ارتباطی با ما)\s*(تهران،.{15,150}?)(?=۰۹۱۲|0912|beauty\.)/)?.[1].trim()
    : id === "kati-jafari" ? footer.match(/آدرس:\s*(.{12,145}?)(?=پشتیبانی:|شماره تماس:)/)?.[1].trim() : undefined;
  for (const offer of structuredSalonOffers($)) {
    const service = master(offer.name, audience, offer.price, offer.durationMinutes);
    if (service?.serviceId && !services.has(service.serviceId)) addService(service);
  }
  const days = id === "goodiflow" ? goodiflowDays($) : [];
  const appointments = days.flatMap(day => day.appointments);
  const addons = [...new Set(days.flatMap(day => day.addons))];
  const coverage = days.length ? { serviceId: "haircut", dates: days.map(day => day.date) } : undefined;
  if (coverage) add("اصلاح مو");
  return { services: [...services.values()], appointments, amenities, addons, coverage, ...(address ? {address: address.startsWith("تهران") ? address : "تهران، " + address} : {}) };
}

export function applyReferralObservation(venue: BeautyVenue, id: ReferralId, observation: ReferralObservation, observedAt: string): BeautyVenue {
  if (!venue.source) return venue;
  const previous = id === "goodiflow" && observation.coverage
    ? venue.source.services.filter(service => service.serviceId !== "full-grooming")
    : venue.source.services;
  const combined = new Map(previous.map(service => [service.serviceId, service]));
  for (const service of observation.services) {
    const fallback = combined.get(service.serviceId);
    combined.set(service.serviceId, service.price === null && fallback?.price ? fallback : service);
  }
  const services = serviceCatalog.flatMap(({ id }) => {
    const service = combined.get(id);
    return service ? [service] : [];
  });
  const fullAddress = observation.address || venue.fullAddress;
  const district = fullAddress ? compactSalonAddress(fullAddress, venue.coordinate ? neighborhoodAt(venue.coordinate) : undefined) : venue.district;
  return { ...venue, district, fullAddress, amenities: [...new Set([...venue.amenities,...observation.amenities])],
    categories: [...new Set([...venue.categories, ...services.flatMap(service => service.category ? [service.category] : [])])],
    source: { ...venue.source, services, appointments: observation.appointments, addons: observation.addons, coverage: observation.coverage, observedAt, priceUrl: observation.services.some(service => service.price !== null) ? referralPages[id] : venue.source.priceUrl },
  };
}

export function selectedReferral(id: ReferralId) {
  return shortlistedBeautyVenues().find(venue => venue.id === "shortlist-" + id);
}

export async function enrichReferralAddress(venue: BeautyVenue, endpoint: string): Promise<BeautyVenue> {
  const fullAddress = venue.fullAddress;
  if (venue.coordinate && fullAddress || !venue.coordinate && !fullAddress) return venue;
  const url = new URL(venue.coordinate ? "reverse" : "api", endpoint.endsWith("/") ? endpoint : endpoint + "/");
  url.searchParams.set("lang", "fa");
  url.searchParams.set("limit", "3");
  if (venue.coordinate) {
    url.searchParams.set("lat", String(venue.coordinate[0]));
    url.searchParams.set("lon", String(venue.coordinate[1]));
  } else if (fullAddress) {
    url.searchParams.set("q", fullAddress);
  }
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { "User-Agent": "TorobBeautyDemoBot/0.1" } });
    if (!response.ok) return venue;
    const data = await response.json();
    for (const feature of (data.features || []).slice(0, 3)) {
      const [lng, lat] = feature.geometry?.coordinates || [];
      const point = [lat, lng];
      const p = feature.properties;
      if (!validCoordinate(point) || !p?.street || !p?.housenumber) continue;
      const houseNumber = normalized(p.housenumber).match(/^\d+$/)?.[0];
      if (!venue.coordinate && (!fullAddress || !houseNumber || !normalized(fullAddress).includes(normalized(p.street)) ||
          !new RegExp("پلاک\\s*" + houseNumber + "(?:\\D|$)").test(normalized(fullAddress)))) continue;
      if (venue.coordinate && (Math.abs(lat - venue.coordinate[0]) > .0003 || Math.abs(lng - venue.coordinate[1]) > .0003)) continue;
      const coordinate = venue.coordinate || point;
      const area = neighborhoodAt(coordinate);
      const address = fullAddress || ["تهران", area, p.street, "پلاک " + p.housenumber].filter(Boolean).join("، ");
      return { ...venue, coordinate, fullAddress: address, district: compactSalonAddress(address, area) };
    }
  } catch { /* The selected-list address and pin remain usable. */ }
  return venue;
}

async function referralText(url: URL, maxBytes: number) {
  const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(12000),
    headers: { "User-Agent": "TorobBeautyDemoBot/0.1" } });
  if (!response.ok) {
    await response.body?.cancel();
    return { status: response.status, text: "" };
  }
  if (!response.body) throw Error("empty_response");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel(); throw Error("response_too_large"); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return { status: response.status, text: Buffer.concat(chunks).toString("utf8") };
}

export async function fetchReferralObservation(id: ReferralId, audience: Audience) {
  const url = new URL(referralPages[id]);
  const robots = await referralText(new URL("/robots.txt", url), 128000);
  if (![200, 404].includes(robots.status) || !robotsAllowed(robots.text, url.pathname, "torobbeautydemobot")) {
    throw Error("robots_unavailable_or_disallowed");
  }
  const page = await referralText(url, 3000000);
  if (page.status !== 200) throw Error("http_" + page.status);
  return parseReferralPage(id, page.text, audience);
}
