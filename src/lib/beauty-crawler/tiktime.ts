import { robotsAllowed } from "../crawler/runner.ts";
import { todayTehran, validDate } from "../sport/club-calendar.ts";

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
      get<{ services: { name: string; duration: number; price: number }[] }>(path),
      get<{ date: string; times: { start_time: string; end_time: string }[];
        orders: { appointment_time: string; duration: number; appointment_end_time: string | null }[] }[]>(path + "days/?start_date=" + date),
    ]);
    return {
      name: employee.name,
      services: profile.services.map(({ name, duration, price }) => ({ name, duration, sourcePrice: price })),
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
    note: "ساعت کاری و رزروهای منبع برای بررسی نمایش داده می‌شوند. قیمت خام است و واحد و نگاشت پکیج‌ها هنوز تأیید نشده.",
  };
}
