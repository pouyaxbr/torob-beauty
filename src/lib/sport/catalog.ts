export type Sport = "tennis" | "padel";
export type TimeRange = "all" | "morning" | "afternoon" | "evening";
export type Court = {
  coverageKnown?:boolean;
  active?: boolean;
  photos?: string[];
  id: string;
  name: string;
  sport: Sport;
  surface: string;
  indoor: boolean;
  priceAdjustment: number;
};
export type Slot = {
  courtId?: string;
  courtName?: string;
  time: string;
  duration: number;
  price: number;
  available: boolean;
};
export type Venue = {
  instagram?: string;
  beauty?: import("../beauty/mixin").BeautySetup;
  external?:{offers:import("../crawler/types").SourceOffer[];ratingSource?:import("../crawler/types").Source};
  installments?: boolean;
  torobOffer?: {percent:number;bonusDays:number;activatedAt:string;bonusEndsAt:string;active?:boolean};
  subscription?: {plan:"quarterly"|"annual";startsAt:string;endsAt:string};
  discounts?: import("./discounts").DiscountCode[];
  connectionTrialGrantedAt?: string;
  settingsCompletedAt?: string;
  commerceReadiness?: { enamadVerified: boolean; gatewayVerified: boolean; gatewayTypes?: ("cash" | "installment")[]; demo?: boolean };
  appearance?: import("./club-calendar").ClubAppearance;
  calendars?: import("./club-calendar").ClubCalendar[];
  bookingWindowDays?: number;
  contactPhone?: string;
  cancellationPolicy?: string;
  siteSlug?: string;
  published?: boolean;
  torobStatus?: "off" | "requested" | "connected";
  services?: import("./mixin-model").ClubService[];
  id: string;
  name: string;
  district: string;
  addressSummary?: string;
  region: import("./location").Region;
  regions?: import("./location").Region[];
  coordinate: [number, number];
  sports: Sport[];
  rating: number;
  reviews: number;
  surface: string;
  indoor: boolean;
  amenities: string[];
  rental: boolean;
  extras: string[];
  connection: "mixin" | "external" | "contact";
  color: string;
  price: number;
  courts: Court[];
};
// Fictional venues and approximate positions for design review, not an inventory feed.
const venueSeeds: Omit<Venue, "courts">[] = [
  {
    id: "sarv",
    name: "باشگاه راکتی سرو",
    district: "شهرک غرب، محدوده بلوار دریا",
    region: "west",
    coordinate: [35.763, 51.367],
    sports: ["tennis", "padel"],
    rating: 4.7,
    reviews: 32,
    surface: "خاک رس",
    indoor: false,
    amenities: ["پارکینگ", "رختکن", "نور شب"],
    rental: true,
    extras: ["اجاره راکت", "سبد توپ", "توپ جمع کن"],
    connection: "mixin",
    color: "clay",
    price: 850000,
  },
  {
    id: "aftab",
    name: "مجموعه ورزشی آفتاب",
    district: "سعادت آباد، محدوده میدان کاج",
    region: "west",
    coordinate: [35.782, 51.375],
    sports: ["tennis", "padel"],
    rating: 4.5,
    reviews: 21,
    surface: "هاردکورت",
    indoor: true,
    amenities: ["رختکن", "کافی شاپ", "دوش"],
    rental: true,
    extras: ["اجاره راکت", "سبد توپ", "توپ جمع کن"],
    connection: "external",
    color: "blue",
    price: 1100000,
  },
  {
    id: "sepidar",
    name: "باشگاه تنیس سپیدار",
    district: "ونک، محدوده خیابان ملاصدرا",
    region: "center",
    coordinate: [35.754, 51.399],
    sports: ["tennis"],
    rating: 4.3,
    reviews: 14,
    surface: "خاک رس",
    indoor: false,
    amenities: ["نور شب", "رختکن"],
    rental: false,
    extras: [],
    connection: "contact",
    color: "green",
    price: 0,
  },
  {
    id: "mehr",
    name: "مجموعه راکتی مهر",
    district: "اقدسیه، محدوده بلوار ارتش",
    region: "north",
    coordinate: [35.801, 51.479],
    sports: ["tennis", "padel"],
    rating: 4.8,
    reviews: 46,
    surface: "هاردکورت",
    indoor: true,
    amenities: ["پارکینگ", "رختکن", "کافی شاپ"],
    rental: true,
    extras: ["اجاره راکت", "سبد توپ", "توپ جمع کن"],
    connection: "mixin",
    color: "green",
    price: 1250000,
  },
];
// Multiple courts are synthetic demo inventory, not observed venue facts.
export const venues: Venue[] = venueSeeds.map((venue) => ({
  ...venue,
  courts: venue.sports.flatMap((sport) =>
    Array.from({ length: venue.connection === "mixin" ? 2 : 1 }, (_, i) => ({
      id: `${venue.id}-${sport}-${i + 1}`,
      name: `زمین ${new Intl.NumberFormat("fa-IR").format(i + 1)}`,
      sport,
      surface:
        sport === "padel"
          ? "چمن مصنوعی"
          : i === 0
            ? venue.surface
            : venue.surface === "خاک رس"
              ? "هاردکورت"
              : "خاک رس",
      indoor: i === 0 ? venue.indoor : !venue.indoor,
      priceAdjustment: i * 100000,
    })),
  ),
}));
export function courtSlotsFor(
  venue: Venue,
  date: string,
  sport: Sport,
  courtId: string,
): Slot[] {
  const court = venue.courts.find((c) => c.id === courtId && c.sport === sport);
  if (!court) return [];
  const alternate =
    venue.courts.filter((c) => c.sport === sport).indexOf(court) > 0;
  return slotsFor(venue, date, sport, "all").map((slot, i) => ({
    ...slot,
    courtId: court.id,
    courtName: court.name,
    time:
      alternate && i < 4 ? ["10:00", "12:00", "14:00", "16:00"][i] : slot.time,
    price: slot.price + court.priceAdjustment,
    available: alternate ? i !== 1 : slot.available,
  }));
}
export const sportLabel = (sport: Sport) =>
  sport === "tennis" ? "تنیس" : "پدل";
export const number = (value: number) =>
  new Intl.NumberFormat("fa-IR").format(value);
export const price = (value: number) => number(value) + " تومان";
export function slotsFor(
  venue: Venue,
  date: string,
  sport: Sport,
  range: TimeRange,
): Slot[] {
  if (venue.connection === "contact") return [];
  const offset =
    (Number(date.slice(-2)) % 2) * 50000 + (sport === "padel" ? 150000 : 0);
  return [
    "09:00",
    "11:00",
    "15:00",
    "17:00",
    "18:00",
    "19:00",
    "20:00",
    "21:00",
  ]
    .map((time, index) => ({
      time,
      duration: 60,
      price:
        venue.price + offset + (Number(time.slice(0, 2)) >= 18 ? 100000 : 0),
      available: index !== (venue.id === "sarv" ? 2 : 1),
    }))
    .filter(
      (slot) =>
        range === "all" ||
        (range === "morning"
          ? Number(slot.time.slice(0, 2)) < 12
          : range === "afternoon"
            ? Number(slot.time.slice(0, 2)) >= 12 &&
              Number(slot.time.slice(0, 2)) < 18
            : Number(slot.time.slice(0, 2)) >= 18),
    );
}
export function dateAt(key: string) {
  return new Date(key + "T12:00:00Z");
}
export function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}
export function shiftDate(key: string, days: number) {
  const date = dateAt(key);
  date.setUTCDate(date.getUTCDate() + days);
  return dateKey(date);
}
export function dateLabel(key: string, weekday = true) {
  return new Intl.DateTimeFormat("fa-IR", {
    ...(weekday ? { weekday: "long" as const } : {}),
    day: "numeric",
    month: "long",
    timeZone: "Asia/Tehran",
  }).format(dateAt(key));
}
export function persianDate(key: string) {
  const parts = new Intl.DateTimeFormat("en-US-u-ca-persian", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
    timeZone: "Asia/Tehran",
  }).formatToParts(dateAt(key));
  const get = (name: string) =>
    Number(parts.find((p) => p.type === name)?.value);
  return { year: get("year"), month: get("month"), day: get("day") };
}
export function calendarMonth(key: string) {
  let start = key;
  while (persianDate(start).day !== 1) start = shiftDate(start, -1);
  const month = persianDate(start).month;
  const days: string[] = [];
  for (
    let day = start;
    persianDate(day).month === month;
    day = shiftDate(day, 1)
  )
    days.push(day);
  return {
    start,
    days,
    offset: (dateAt(start).getUTCDay() + 1) % 7,
    title: new Intl.DateTimeFormat("fa-IR", {
      year: "numeric",
      month: "long",
      timeZone: "Asia/Tehran",
    }).format(dateAt(start)),
  };
}
