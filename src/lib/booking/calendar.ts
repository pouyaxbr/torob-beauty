import { shiftDate } from "./catalog.ts";
import { persianDigits } from "../shared/numbers.ts";
export const weekdays = [
  { id: 6, label: "شنبه" },
  { id: 0, label: "یکشنبه" },
  { id: 1, label: "دوشنبه" },
  { id: 2, label: "سه شنبه" },
  { id: 3, label: "چهارشنبه" },
  { id: 4, label: "پنجشنبه" },
  { id: 5, label: "جمعه" },
];
export type WeeklySlot = {
  start: string;
  end: string;
  price: number;
  days: number[];
  dayPrices?: Record<string, number>;
};
export type WeeklyCalendar = {
  serviceIds?: string[];
  id: string;
  name: string;
  courtIds: string[];
  rolling?: boolean;
  from: string;
  to: string;
  rows: WeeklySlot[];
};
export function todayTehran(now=Date.now()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(now));
}
export function validDate(date: unknown): date is string {
  return (
    typeof date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date + "T12:00:00Z")) &&
    new Date(date + "T12:00:00Z").toISOString().slice(0, 10) === date
  );
}
export function calendarDates(from: string, to: string) {
  if (
    !validDate(from) ||
    !validDate(to) ||
    to < from ||
    (Date.parse(to) - Date.parse(from)) / 86400000 > 89
  )
    throw Error("بازه تقویم باید بین ۱ تا ۹۰ روز باشد.");
  const days: string[] = [];
  for (let d = from; d <= to; d = shiftDate(d, 1)) days.push(d);
  return days;
}
export function rollingCalendarDates(days = 14, today = todayTehran()) {
  if (![7, 14, 30, 60, 90].includes(days) || !validDate(today))
    throw Error("بازه رزرو مجموعه معتبر نیست.");
  return Array.from({ length: days + 1 }, (_, i) => shiftDate(today, i));
}
export function validateWeeklyProgram(rows: WeeklySlot[]) {
  const minute = (time: string, endOfDay = false) =>
    endOfDay && time === "24:00"
      ? 1440
      : /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
        ? Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
        : NaN;
  for (const [index, row] of rows.entries()) {
    const start = minute(row.start),
      end = minute(row.end, true);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
      throw Error(`ساعت شروع و پایان بازه ${index + 1} را بررسی کن.`);
    if (
      !row.days.length ||
      row.days.some(
        (d) =>
          !Number.isSafeInteger(row.dayPrices?.[String(d)] ?? row.price) ||
          (row.dayPrices?.[String(d)] ?? row.price) <= 0,
      )
    )
      throw Error(`برای بازه ${index + 1} حداقل یک روز و قیمت معتبر وارد کن.`);
  }
  for (const day of weekdays) {
    const selected = rows
      .filter((r) => r.days.includes(day.id))
      .sort((a, b) => a.start.localeCompare(b.start));
    const index = selected.findIndex((r, i) => i > 0 && r.start < selected[i - 1].end);
    if (index > 0) {
      const a = selected[index - 1], b = selected[index];
      throw Error(persianDigits(`بازه ساعت ${b.start} تا ${b.end} در ${day.label} با بازه ${a.start} تا ${a.end} تداخل دارد.`));
    }
  }
}
export function bookingDateAllowed(
  date: string,
  days = 14,
  today = todayTehran(),
) {
  return validDate(date) && date >= today && date <= shiftDate(today, days);
}
export const themeColors = [
  {
    id: "indigo",
    label: "نیلی",
    lightText: "#ffffff",
    light: "#4f46e5",
    dark: "#a5b4fc",
    lightHover: "#4338ca",
    darkHover: "#c7d2fe",
  },
  {
    id: "blue",
    label: "آبی",
    lightText: "#ffffff",
    light: "#2563eb",
    dark: "#93c5fd",
    lightHover: "#1d4ed8",
    darkHover: "#bfdbfe",
  },
  {
    id: "green",
    label: "سبز",
    lightText: "#ffffff",
    light: "#047857",
    dark: "#6ee7b7",
    lightHover: "#065f46",
    darkHover: "#a7f3d0",
  },
  {
    id: "red",
    label: "قرمز",
    lightText: "#ffffff",
    light: "#dc2626",
    dark: "#fca5a5",
    lightHover: "#b91c1c",
    darkHover: "#fecaca",
  },
  {
    id: "orange",
    label: "نارنجی",
    lightText: "#2b1707",
    light: "#f97316",
    dark: "#fdba74",
    lightHover: "#fb923c",
    darkHover: "#fed7aa",
  },
  {
    id: "purple",
    label: "بنفش",
    lightText: "#ffffff",
    light: "#9333ea",
    dark: "#d8b4fe",
    lightHover: "#7e22ce",
    darkHover: "#e9d5ff",
  },
] as const;
export type SiteAppearance = {
  mode: "light" | "dark";
  color: (typeof themeColors)[number]["id"];
};

// Existing site calendars can become recurring without rewriting booked capacity.
export function enableRollingCalendars(
  data: import("./demo-inventory.ts").DemoInventory,
) {
  let changed = false;
  const venues = data.venues.map((venue) => {
    if (
      !venue.siteSlug ||
      !venue.calendars?.some((calendar) => !calendar.rolling)
    )
      return venue;
    const calendars = venue.calendars.map((calendar) => ({
      ...calendar,
      rolling: true,
    }));
    try {
      for (const court of venue.courts)
        validateWeeklyProgram(
          calendars
            .filter((calendar) => calendar.courtIds.includes(court.id))
            .flatMap((calendar) => calendar.rows),
        );
    } catch {
      return venue;
    } // Dated programs with overlapping weekly hours need an explicit edit.
    changed = true;
    return { ...venue, calendars };
  });
  return changed ? { ...data, venues } : data;
}

export function nextWeeklySlot(previous: WeeklySlot): WeeklySlot {
  const parse = (time: string) =>
    time === "24:00"
      ? 1440
      : /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
        ? Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
        : NaN;
  const duration = parse(previous.end) - parse(previous.start),
    start = parse(previous.end) % 1440,
    end = start + duration;
  if (
    !Number.isFinite(duration) ||
    duration <= 0 ||
    !Number.isFinite(start) ||
    end > 1440
  )
    throw Error(
      "ساعت بازه قبلی را بررسی کن؛ بازه تازه نباید از پایان روز بگذرد.",
    );
  const clock = (value: number) =>
    String(Math.floor(value / 60)).padStart(2, "0") +
    ":" +
    String(value % 60).padStart(2, "0");
  return {
    start: clock(start),
    end: clock(end),
    price: previous.price,
    days: [...previous.days],
    ...(previous.dayPrices ? { dayPrices: { ...previous.dayPrices } } : {}),
  };
}

// Court times are local Tehran wall times; booking closes at the start, not at the end.
export function slotHasStarted(date:string,time:string,now=Date.now()){
 const start=Date.parse(`${date}T${time}:00+03:30`);
 return !Number.isFinite(start) || start<=now;
}
