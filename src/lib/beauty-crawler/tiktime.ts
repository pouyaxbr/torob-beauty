import { money, normalized } from "./normalize.ts";
import type { ExternalAppointment } from "../beauty/demo.ts";
import { robotsAllowed } from "./robots.ts";
import { todayTehran, validDate } from "../booking/calendar.ts";

const storePath = "/api/v1/site/store/loooi/";
const origin = "https://api.tiktimeapp.ir";
const agent = "TorobBeautyDemoBot";

export async function inspectLoooiCalendar(date = todayTehran()) {
  if (!validDate(date) || date < todayTehran()) throw Error("invalid_date");
  const signal = AbortSignal.timeout(9000);
  const options = { signal, redirect: "error" as const, headers: { "User-Agent": agent }, cache: "no-store" as const };
  const robots = await fetch(origin + "/robots.txt", options);
  if (!robots.ok && robots.status !== 404) throw Error("calendar_unavailable");
  const rules = robots.ok ? await robots.text() : "";
  async function get<T>(path: string): Promise<T> {
    if (!robotsAllowed(rules, path.split("?")[0], agent.toLowerCase())) throw Error("calendar_unavailable");
    const response = await fetch(origin + path, options);
    if (!response.ok) throw Error("calendar_unavailable");
    return response.json();
  }
  const store = await get<{employees: { id: string; name: string }[]}>(storePath);
  const staff = await Promise.all(store.employees.slice(0, 4).map(async employee => {
    if (!/^[\da-f-]{36}$/i.test(employee.id)) throw Error("calendar_unavailable");
    const path = storePath + "employee/" + employee.id + "/";
    const [profile, calendar] = await Promise.all([
      get<{ services: { name: string; description?: string; duration: number; price: number }[] }>(path),
      get<{ date: string; times: { start_time: string; end_time: string }[];
        orders: { appointment_time: string; duration: number; appointment_end_time: string | null }[] }[]>(path + "days/?start_date=" + date),
    ]);
    return {
      name: employee.name,
      services: profile.services.map(({ name, description, duration, price }) => ({ name, description, duration, sourcePrice: price })),
      calendar: calendar.map(day => ({
        date: day.date,
        workingHours: day.times.map(({ start_time, end_time }) => ({ start: start_time, end: end_time })),
        reserved: day.orders.map(({ appointment_time, duration, appointment_end_time }) => ({
          start: appointment_time, duration, end: appointment_end_time,
        })),
      })),
    };
  }));
  return {
    bookingUrl: "https://tiktime.me/loooi",
    date,
    staff,
    note: "ساعت کاری و رزروهای منبع فقط در ابزار بررسی دیده می‌شوند. در ترب قیمت و ساعت پکیج پایهٔ هیرکات نمایش داده می‌شود.",
  };
}

function clockMinutes(value: unknown) {
  const match = typeof value === "string" && value.match(/^([01]\d|2[0-3]):([0-5]\d)(?::00)?$/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

type LoooiCalendar = Awaited<ReturnType<typeof inspectLoooiCalendar>>;
type LoooiService = LoooiCalendar["staff"][number]["services"][number];

export function mapLoooiPackage(service: LoooiService) {
  const name = normalized(service.name);
  const description = normalized(service.description);
  const labels = new Set<string>();
  if (/هیرکات|اصلاح مو|نرخ اصلاح/.test(description)) labels.add("haircut");
  if (/استایل|حالت دهی/.test(description)) labels.add("hair-styling");
  if (/فیشیال|فیشال/.test(description)) labels.add("skin-care");
  const kind: "base" | "vip" | "bundle" | "unknown" = /^هیرکات تخصصی\s*\+\s*استایل$/.test(description) ? "base"
    : /وی[ ‌-]*آی[ ‌-]*پی|^vip$/i.test(name) && labels.has("haircut") ? "vip"
    : labels.size > 1 ? "bundle" : "unknown";
  return {
    name: service.name,
    description,
    serviceIds: [...labels],
    price: money(service.sourcePrice, "IRT"),
    duration: service.duration,
    kind,
  };
}

export function loooiHaircut(calendar: LoooiCalendar) {
  const staff = calendar.staff.find(person => person.services.some(service =>
    mapLoooiPackage(service).kind === "base"));
  const haircut = staff?.services.map(mapLoooiPackage).find(service => service.kind === "base");
  const price = haircut?.price ?? null;
  const duration = haircut?.duration;
  if (!staff || !duration || !Number.isInteger(duration) || duration < 15 || duration > 180 || price === null) {
    throw Error("base_haircut_unverified");
  }
  const slots = new Map<string, ExternalAppointment>();
  for (const day of staff.calendar) {
    if (!validDate(day.date) || day.date < calendar.date) continue;
    const reserved = day.reserved.map(order => {
      const start = clockMinutes(order.start);
      const end = clockMinutes(order.end) ?? (start !== null && Number.isInteger(order.duration) && order.duration > 0
        ? start + order.duration : null);
      return start !== null && end !== null && end > start ? { start, end } : null;
    });
    if (reserved.some(order => order === null)) continue;
    for (const hours of day.workingHours) {
      const start = clockMinutes(hours.start);
      const end = clockMinutes(hours.end);
      if (start === null || end === null) continue;
      for (let minute = start; minute + duration <= end; minute += duration) {
        if (reserved.some(order => order && minute < order.end && order.start < minute + duration)) continue;
        const time = [Math.floor(minute / 60), minute % 60].map(value => String(value).padStart(2, "0")).join(":");
        slots.set(day.date + "/" + time, { date: day.date, time, duration, price, serviceId: "haircut" });
      }
    }
  }
  return { price, duration, appointments: [...slots.values()] };
}
