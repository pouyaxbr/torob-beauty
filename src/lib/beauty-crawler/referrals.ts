import { load, type CheerioAPI } from "cheerio";
import { robotsAllowed } from "./robots.ts";
import { compactSalonAddress } from "../beauty/address.ts";
import { services as serviceCatalog, publicServicesFor, type Audience } from "../beauty/catalog.ts";
import type { BeautyVenue, ExternalAddon, ExternalAppointment } from "../beauty/demo.ts";
import { validDate } from "../booking/calendar.ts";
import { validCoordinate } from "../booking/location.ts";
import { neighborhoodAt } from "../booking/neighborhoods.ts";
import { mapService, masterAmenities, money, normalized } from "./normalize.ts";
import { structuredSalonOffers, structuredSalonDetails } from "./parse.ts";
import { inspectLoooiCalendar, loooiHaircut } from "./tiktime.ts";
import { shortlistedBeautyVenues } from "./shortlist.ts";

export const referralPages = {
  doctorcut: "https://nobatgir.com/doctorcut",
  farimah: "https://farimaahsalon.ir/price-list/",
  goodiflow: "https://masoudgoodi.com/fa/booking",
  nourzha: new URL("https://nourzha.com/قیمت-خدمات-سالن-زیبایی-نورژا/").href,
  "kati-jafari": "https://www.katibeauty.com/",
  loooi: "https://loooi.ir/",
} as const;

export type ReferralId = keyof typeof referralPages;
type Observed = NonNullable<BeautyVenue["source"]>["services"][number];
export const referralIds = Object.keys(referralPages) as ReferralId[];
export type ReferralObservation = { pages?: string[]; coordinate?: [number, number]; phone?: string; bookingUrl?: string; services: Observed[]; appointments: ExternalAppointment[]; amenities: string[]; addons?: string[]; serviceAddons?: ExternalAddon[]; sourceNailPrices?: { name: string; price: number }[]; calendarRead?: boolean; address?: string; coverage?: { serviceId: string; dates: string[] } };

export function referralObservedDays(observation: ReferralObservation) {
  return observation.coverage?.dates.length ?? new Set(observation.appointments.map(slot => slot.date)).size;
}

const serviceAliases: Record<string, string> = {
  "کوتاهی": "کوتاهی مو", "کراتین": "کراتین مو", "مش": "هایلایت مو", "بافت": "بافت مو",
  "کرلی": "حالت دادن مو", "کرلی مو": "حالت دادن مو", "پاکسازی": "پاکسازی پوست",
};

const nailAddons: [RegExp, string][] = [
  [/فرنچ/, "فرنچ"], [/کروم/, "کروم"], [/تغییر فرم/, "تغییر فرم"],
  [/کف سابی|پدیکور خیس/, "کف‌سابی و پدیکور خیس"], [/ناخن شکسته/, "ترمیم شکستگی ناخن"],
  [/بیس لمینیت/, "تقویت با لمینیت"], [/آمبره/, "آمبره ناخن"],
  [/تاپ کات/, "تاپ‌کات"], [/لنز یک ناخن/, "لنز ناخن"],
];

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

function livewireOffers($: CheerioAPI, audience: Audience) {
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
            if (day.closed) return slots.some(slot => slot.available) ? [] : [{ date: day.date, appointments: [], addons: [] }];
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
      const days = visit(row);
      if (days.length && new Set(days.map(day => day.date)).size === days.length) return days;
    } catch { continue; }
  }
  return [];
}

export function parseReferralPage(id: ReferralId | null, html: string, audience: Audience): ReferralObservation {
  const $ = load(html);
  const explicitAmenities = $("[itemprop=amenityFeature] [itemprop=name], [data-amenity], .salon-amenities li").map((_, el) =>
    $(el).attr("content") || $(el).attr("data-amenity") || $(el).text()).get();
  const details = structuredSalonDetails($);
  const amenities = masterAmenities([...explicitAmenities, ...details.amenities]).amenities;
  const services = new Map<string, Observed>();
  const serviceAddons = new Map<string, ExternalAddon>();
  const sourceNailPrices: { name: string; price: number }[] = [];
  let appointments: ExternalAppointment[] = [];
  let calendarRead = false;
  function addService(service: Observed | null) {
    if (!service?.serviceId) return;
    const previous = services.get(service.serviceId);
    if (!previous || service.price !== null && (previous.price === null || service.price < previous.price)) services.set(service.serviceId, service);
  }
  function add(name: string, pricing = "", timing = "", category?: Observed["category"]) {
    const match = normalized(pricing).match(currencyPattern);
    const service = master(serviceAliases[normalized(name)] ?? name, audience, match ? money(match[1], match[2]) : null, duration(timing));
    if (category && service?.category !== category) return;
    addService(service);
  }
  const offers = livewireOffers($, audience);
  if (offers.length) {
    for (const service of offers) addService(service);
  } else if ($(".work-name").length && $(".price-box").length) {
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
    $(".elementor-widget-price-list").each((_, widget) => {
      const section = normalized($(widget).parent().children().find("h2").first().text());
      const unit = section.match(/تومان|ریال/)?.[0];
      if (!unit || /ماساژ|اپیلاسیون/.test(section)) return;
      $(widget).find(".elementor-price-list-item").each((_, item) => {
        const name = normalized($(item).find(".elementor-price-list-title").text());
        const rawPrice = normalized($(item).find(".elementor-price-list-price").text());
        const amount = rawPrice.match(/^(?:از\s*)?([\d/,٬]+)/)?.[1]?.replaceAll("/", "");
        const price = money(amount, unit);
        if (/خدمات ناخن/.test(section)) {
          const addon = nailAddons.find(([pattern]) => pattern.test(name));
          if (addon) {
            // Different units and variants stay separate internally.
            serviceAddons.set(name, { category: "nails", name: addon[1], price });
            return;
          }
          if (/ریمو/.test(name)) return;
          const gel = /ژلیش|لاک ژل/.test(name);
          const treatment = name.match(/مانیکور|پدیکور/)?.[0];
          if (gel && treatment) {
            addService(master(treatment === "مانیکور" ? "ژلیش دست و مانیکور" : "ژلیش پا و پدیکور",
              audience, price, null));
          } else if (/^(?:لاک ژل|مانیکور|پدیکور)/.test(name)) {
            if (price !== null) sourceNailPrices.push({ name, price });
            addService(master(treatment === "پدیکور" ? "ژلیش پا و پدیکور" : "ژلیش دست و مانیکور",
              audience, null, null));
          }
          return;
        }
        if (/هایفو|مزونیدلینگ|کربوکسی|لاین تخصصی|^بک فشیال|پاکسازی.*دست/.test(name)) return;
        const serviceName = /خدمات صورت/.test(section) && name === "ابرو" ? "اصلاح ابرو" : name;
        addService(master(serviceAliases[serviceName] ?? serviceName, audience, price, null));
      });
    });
  } else if (id === "kati-jafari") {
    $(".swiper-slide .info p").each((_, el) => add($(el).text()));
    const menu = $("section").filter((_, el) => $(el).find("h4").toArray().some(h => normalized($(h).text()) === "لیست خدمات")).first();
    menu.find("a").filter((_, el) => normalized($(el).text()) === "شینیون").each((_, el) => add($(el).text()));
    if (/پاکسازی و مراقبت پوست/.test(normalized($("footer").text()))) add("پاکسازی پوست");
    const bookingForm = $('input[name="turn_id"]').first().closest("form");
    const bookableServices: Observed[] = [];
    bookingForm.find('input[name="services_id_field[]"]').each((_, input) => {
      const label = $(input).closest("label");
      const title = normalized(label.find(".service-info .title").text());
      if (!title) return;
      add(title, label.find(".service-info .price").text());
      const match = normalized(label.find(".service-info .price").text()).match(currencyPattern);
      const service = master(serviceAliases[title] ?? title, audience, match ? money(match[1], match[2]) : null, null);
      if (service?.serviceId) bookableServices.push(service);
    });
    calendarRead = bookableServices.length > 0;
    appointments = bookingForm.find('.wokrkings[data-id]').toArray().flatMap(element => {
      const tile = $(element);
      const date = tile.attr("data-id");
      const option = tile.find('input[name="turn_id"]:not([disabled])');
      const [start, end] = tile.find("p strong").map((_, part) => normalized($(part).text())).get();
      if (!date || !validDate(date) || !option.length || !start || !end ||
          !/^([01]\d|2[0-3]):[0-5]\d$/.test(start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(end) ||
          /رزرو شده/.test(normalized(tile.text()))) return [];
      const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
      const length = minutes(end) - minutes(start);
      return length > 0 ? bookableServices.flatMap(service => service.serviceId ?
        [{ date, time: start, duration: length, serviceId: service.serviceId, price: service.price }] : []) : [];
    });
  }
  $("section").each((_, element) => {
    const section = $(element);
    if (!section.find("h4").toArray().some(title => /^خدمات\s*\(مو\)$/.test(normalized($(title).text())))) return;
    section.find("a.product__item .product__price").each((_, title) => {
      const label = normalized($(title).text());
      add(serviceAliases[label] ?? label, "", "", "hair");
    });
  });
  const footer = normalized($("footer").text());
  const address = id === "nourzha" ? footer.match(/(?:ارتباطی با ما)\s*(تهران،.{15,150}?)(?=۰۹۱۲|0912|beauty\.)/)?.[1].trim()
    : id === "kati-jafari" ? footer.match(/آدرس:\s*(.{12,145}?)(?=پشتیبانی:|شماره تماس:)/)?.[1].trim() : undefined;
  const fullAddress = (address || details.address)?.replace(/^تهران(?:[،,]\s*تهران)+(?=[،,]|$)/, "تهران")
    .replace(/پلاک\s+پلاک/g, "پلاک");
  const bookingUrl = id === "nourzha" ? $("a[href]").toArray().map(element => $(element).attr("href"))
    .find(url => url === "https://nourzha.vaghteghabli.com/auth/login?returnUrl=%2Forder") : undefined;
  for (const offer of structuredSalonOffers($)) {
    const service = master(offer.name, audience, offer.price, offer.durationMinutes);
    if (service?.serviceId && !services.has(service.serviceId)) addService(service);
  }
  const days = id === "goodiflow" ? goodiflowDays($) : [];
  if (days.length) appointments = days.flatMap(day => day.appointments);
  const addons = [...new Set(days.flatMap(day => day.addons))];
  const coverage = days.length ? { serviceId: "haircut", dates: days.map(day => day.date) } : undefined;
  if (coverage) add("اصلاح مو");
  return { services: [...services.values()], appointments, amenities, addons, coverage,
    ...(calendarRead ? { calendarRead } : {}), ...(sourceNailPrices.length ? { sourceNailPrices } : {}),
    ...(serviceAddons.size ? { serviceAddons: [...serviceAddons.values()] } : {}), ...(fullAddress ? {address: fullAddress.startsWith("تهران") ? fullAddress : "تهران، " + fullAddress} : {}),
    ...(details.phone ? {phone: details.phone} : {}), ...(details.coordinate ? {coordinate: details.coordinate} : {}), ...(bookingUrl ? {bookingUrl} : {}) };
}

export function applyReferralObservation(venue: BeautyVenue, id: ReferralId, observation: ReferralObservation, observedAt: string): BeautyVenue {
  if (!venue.source) return venue;
  const previous = venue.source.services.filter(service => {
    if (id === "goodiflow" && observation.coverage) return service.serviceId !== "full-grooming";
    if (id === "loooi" && observation.calendarRead) return service.serviceId === "haircut";
    return true;
  });
  const combined = new Map(previous.map(service => [service.serviceId, service]));
  for (const service of observation.services) {
    const fallback = combined.get(service.serviceId);
    combined.set(service.serviceId, { ...service,
      price: service.price ?? fallback?.price ?? null,
      priceObservedAt: service.price === null ? fallback?.priceObservedAt : observedAt,
      durationMinutes: service.durationMinutes ?? fallback?.durationMinutes ?? null,
    });
  }
  const services = serviceCatalog.flatMap(({ id }) => {
    const service = combined.get(id);
    return service ? [service] : [];
  });
  const fullAddress = observation.address || venue.fullAddress;
  const coordinate = venue.coordinate ?? observation.coordinate ?? null;
  const district = fullAddress ? compactSalonAddress(fullAddress, coordinate ? neighborhoodAt(coordinate) : undefined) : venue.district;
  return { ...venue, district, fullAddress, coordinate, amenities: [...new Set([...venue.amenities,...observation.amenities])],
    categories: [...new Set([...venue.categories, ...services.flatMap(service => service.category ? [service.category] : [])])],
    source: { ...venue.source, services,
      phone: observation.phone ?? venue.source.phone,
      bookingUrl: observation.bookingUrl ?? venue.source.bookingUrl,
      priceUrl: observation.services.some(service => service.price !== null) ? referralPages[id] : venue.source.priceUrl,
      ...(observation.serviceAddons ? { serviceAddons: observation.serviceAddons } : {}),
      ...(observation.coverage || observation.calendarRead || observation.appointments.length
        ? { appointments: observation.appointments, addons: observation.addons, coverage: observation.coverage, observedAt } : {}),
      profileObservedAt: observedAt,
    } };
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

async function referralText(url: URL, maxBytes: number, signal: AbortSignal) {
  const response = await fetch(url, { redirect: "manual", signal,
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

export async function inspectReferralPage(url: URL, audience: Audience, id: ReferralId | null = null) {
  // Requests originate only from the reviewed registry or a path on a reviewed origin.
  if (!Object.values(referralPages).some(page => new URL(page).origin === url.origin) ||
      url.username || url.password) throw Error("source_not_registered");
  const signal = AbortSignal.timeout(id === "kati-jafari" ? 35000 : 15000);
  const robots = await referralText(new URL("/robots.txt", url), 128000, signal);
  const allowed = (path: string) => robotsAllowed(robots.text, path, "torobbeautydemobot");
  if (![200, 404].includes(robots.status) || !allowed(url.pathname + url.search)) {
    throw Error("robots_unavailable_or_disallowed");
  }
  const page = await referralText(url, 3000000, signal);
  if (page.status !== 200) throw Error("http_" + page.status);
  const observation = parseReferralPage(id, page.text, audience);
  observation.pages = [url.href];
  if (id === "kati-jafari" && url.pathname === "/") {
    const $ = load(page.text);
    const category = $("section").filter((_, element) =>
      $(element).find("h4").toArray().some(title => normalized($(title).text()) === "لیست خدمات"),
    ).find("a").filter((_, element) => normalized($(element).text()) === "مو").first().attr("href");
    const calendarPaths = ["/personnel/4422", "/personnel/5", "/personnel/6",
      "/personnel/8", "/personnel/10", "/personnel/12", "/personnel/13", "/personnel/14", "/personnel/17"];
    const personnel = new Set($('a[href*="/personnel/"]').toArray().flatMap(element => {
      const href = $(element).attr("href");
      return href && URL.canParse(href, url) ? [new URL(href, url).pathname] : [];
    }));
    const serviceIndex = new Map(observation.services.map(service => [service.serviceId, service]));
    const slotIndex = new Map<string, ExternalAppointment>();
    let readCalendars = 0;
    for (const path of [category, ...calendarPaths.filter(path => personnel.has(path))]) {
      if (!path || !URL.canParse(path, url)) continue;
      const target = new URL(path, url);
      if (target.origin !== url.origin || target.username || target.password || target.search ||
          !/^\/(?:personnel\/)?\d+$/.test(target.pathname) || !allowed(target.pathname)) continue;
      await new Promise(resolve => setTimeout(resolve, 1000));
      const secondary = await referralText(target, 3000000, signal).catch(() => undefined);
      if (secondary?.status === 403 || secondary?.status === 429) break;
      if (secondary?.status !== 200) continue;
      observation.pages.push(target.href);
      const parsed = parseReferralPage(target.pathname.startsWith("/personnel/") ? id : null, secondary.text, audience);
      if (parsed.calendarRead) readCalendars++;
      for (const service of parsed.services) {
        const previous = serviceIndex.get(service.serviceId);
        if (!previous || service.price !== null && (previous.price === null || service.price < previous.price)) {
          serviceIndex.set(service.serviceId, service);
        }
      }
      for (const slot of parsed.appointments) {
        const key = [slot.serviceId, slot.date, slot.time].join("/");
        const existing = slotIndex.get(key);
        if (!existing || slot.price !== null && (existing.price === null || slot.price < existing.price)) slotIndex.set(key, slot);
      }
    }
    observation.services = [...serviceIndex.values()];
    observation.appointments = [...slotIndex.values()].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
    if (readCalendars) observation.calendarRead = true;
  }
  return observation;
}

export function mapLoooiCalendar(calendar: Awaited<ReturnType<typeof inspectLoooiCalendar>>, audience: Audience): ReferralObservation {
  const haircut = loooiHaircut(calendar);
  const service = master("اصلاح مو", audience, haircut.price, haircut.duration);
  return { pages: [calendar.bookingUrl], bookingUrl: calendar.bookingUrl,
    services: service ? [service] : [], appointments: haircut.appointments, amenities: [], calendarRead: true };
}

export async function fetchReferralObservation(id: ReferralId, audience: Audience): Promise<ReferralObservation> {
  return id === "loooi" ? mapLoooiCalendar(await inspectLoooiCalendar(), audience)
    : inspectReferralPage(new URL(referralPages[id]), audience, id);
}

export function hasReferralEvidence(observation: ReferralObservation) {
  return !!(observation.calendarRead || observation.appointments.length || observation.coverage?.dates.length || observation.services.length ||
    observation.amenities.length || observation.address || observation.phone || observation.bookingUrl || observation.coordinate);
}

export function newerReferral(current: BeautyVenue, candidate?: BeautyVenue | null) {
  if (candidate?.id !== current.id) return current;
  const time = (value?: string) => Date.parse(value ?? "") || 0;
  const [profile, other] = time(candidate.source?.profileObservedAt ?? candidate.source?.observedAt) >=
    time(current.source?.profileObservedAt ?? current.source?.observedAt) ? [candidate, current] : [current, candidate];
  if (!profile.source || !other.source?.observedAt ||
      time(other.source.observedAt) <= time(profile.source.observedAt)) return profile;
  const { appointments, addons, coverage, observedAt } = other.source;
  return { ...profile, source: { ...profile.source, appointments, addons, coverage, observedAt } };
}
