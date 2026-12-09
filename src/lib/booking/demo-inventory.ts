import {beautyResource,beautySlots} from "../beauty/appointments.ts";
import {
  courtSlotsFor,
  venues,
  type Slot,
  type Venue,
  type Sport,
} from "./catalog.ts";
import { bookingDateAllowed, slotHasStarted, todayTehran } from "./calendar.ts";
export function publicManagedSlots(
  data: DemoInventory,
  venue: Venue,
  date: string,
  sport: Sport,
  courtId: string,
): ManagedSlot[] {
  if (venue.connection === "external" && !venue.beauty) return [];
  const now=data.serverNow ?? Date.now();
  const court = venue.courts.find(c=>c.id===courtId);
  if (!court || court.active === false) return [];
  if (
    venue.siteSlug &&
    !bookingDateAllowed(date, venue.bookingWindowDays || 14,todayTehran(now))
  )
    return [];
  return managedSlots(data, venue, date, sport, courtId,todayTehran(now)).map(slot=>{const expired=slotHasStarted(date,slot.time,now);return {...slot,expired,available:slot.available&&!expired};});
}
export type ManagedSlot = Slot & {
  bookingGroup?:string;
  bookingOrderNumber?:string;
  busy?:boolean;
  expired?:boolean;
  visitorId?: string;
  discount?: {id:string;code:string;amount:number};
  state: "open" | "closed" | "reserved";
  source?: "phone" | "onsite" | "online";
  orderNumber?: string;
  createdAt?: string;
  extras?: {
    id: string;
    name: string;
    price: number;
    quantity: number;
    unit: "each" | "session";
  }[];
  calendarId?: string;
  override?: boolean;
  fixture?: boolean;
  orderStatus?: "reserved" | "completed" | "cancelled";
  internalNote?: string;
  payment?: {
    received: number;
    gatewayReceived?: number;
    updatedAt: string;
    gateway?: {
      provider: string;
      transactionId?: string;
      reference?: string;
      paidAt?: string;
    };
  };
  customer?: { firstName: string; lastName: string; phone: string };
};
export type DemoInventory = {
  serverNow?:number;
  version: 1;
  orderSequence?: number;
  archivedOrders?: (ManagedSlot & {
    venueId: string;
    date: string;
    courtId: string;
  })[];
  venues: Venue[];
  schedules: Record<string, ManagedSlot[]>;
};
export const initialInventory: DemoInventory = {
  version: 1,
  venues,
  schedules: {},
};
export const scheduleKey = (venueId: string, date: string, courtId: string) =>
  `${venueId}/${date}/${courtId}`;
export function managedSlots(
  data: DemoInventory,
  venue: Venue,
  date: string,
  sport: Sport,
  courtId: string,
  asOf = todayTehran(),
): ManagedSlot[] {
  if(venue.beauty && beautyResource(courtId))return beautySlots(data,venue,date,courtId,asOf);
  const stored = data.schedules[scheduleKey(venue.id, date, courtId)];
  const rolling = (venue.calendars ?? []).filter((c) => c.rolling);
  if (!rolling.length) {
    if (venue.siteSlug && !stored) return [];
    return (
      stored ??
      courtSlotsFor(venue, date, sport, courtId).map((slot) => ({
        ...slot,
        state: slot.available ? "open" : "reserved",
        fixture: !slot.available,
      }))
    );
  }
  const today = asOf;
  const ids = new Set(rolling.map((c) => c.id));
  const result = (stored ?? [])
    .filter(
      (s) =>
        date < today ||
        !ids.has(s.calendarId ?? "") ||
        s.state !== "open" ||
        s.override,
    )
    .map((s) => ({ ...s }));
  if (!bookingDateAllowed(date, venue.bookingWindowDays || 14, today))
    return result;
  const day = new Date(date + "T12:00:00Z").getUTCDay();
  const court = venue.courts.find((c) => c.id === courtId);
  if (!court) return result;
  for (const calendar of rolling.filter((c) => c.courtIds.includes(courtId)))
    for (const row of calendar.rows.filter((r) => r.days.includes(day))) {
      const start = minute(row.start),
        end = minute(row.end);
      if (
        result.some(
          (s) => start < minute(s.time) + s.duration && minute(s.time) < end,
        )
      )
        continue;
      result.push({
        courtId,
        courtName: court.name,
        time: row.start,
        duration: end - start,
        price: row.dayPrices?.[String(day)] ?? row.price,
        state: "open",
        available: true,
        calendarId: calendar.id,
      });
    }
  return result.sort((a, b) => a.time.localeCompare(b.time));
}

const minute = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
export function putSlot(
  slots: ManagedSlot[],
  next: ManagedSlot,
  originalTime?: string,
): ManagedSlot[] {
  if (
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(next.time) ||
    !Number.isInteger(next.duration) ||
    next.duration <= 0 ||
    minute(next.time) + next.duration > 1440
  )
    throw new Error("ساعت شروع و پایان را درست وارد کن.");
  if (!Number.isSafeInteger(next.price) || next.price <= 0)
    throw new Error("قیمت را به تومان و بیشتر از صفر وارد کن.");
  const original = slots.find((s) => s.time === originalTime);
  if (originalTime && !original)
    throw new Error("سانس تغییر کرده؛ تقویم را دوباره بررسی کن.");
  if (original?.state === "reserved")
    throw new Error("سانس رزروشده قابل تغییر نیست.");
  if (
    slots.some(
      (s) =>
        s.time !== originalTime &&
        minute(next.time) < minute(s.time) + s.duration &&
        minute(next.time) + next.duration > minute(s.time),
    )
  )
    throw new Error("این بازه با یک سانس دیگر تداخل دارد.");
  return [
    ...slots.filter((s) => s.time !== originalTime),
    { ...next, available: next.state === "open" },
  ].sort((a, b) => a.time.localeCompare(b.time));
}
export function changeSlot(
  slots: ManagedSlot[],
  time: string,
  state: ManagedSlot["state"],
  source?: ManagedSlot["source"],
): ManagedSlot[] {
  const slot = slots.find((s) => s.time === time);
  if (!slot) throw new Error("سانس پیدا نشد.");
  if (slot.fixture)
    throw new Error("این رزرو اولیه نمونه است و از این پنل تغییر نمی کند.");
  if (slot.state !== "open" && state !== "open")
    throw new Error("این سانس آزاد نیست.");
  return slots.map((s) =>
    s.time === time
      ? {
          ...s,
          state,
          source: state === "reserved" ? source : undefined,
          available: state === "open",
        }
      : s,
  );
}
