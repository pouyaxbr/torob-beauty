import type { Sport, Venue, Slot } from "./catalog";
export type Point = [number, number];
export type VenueFilters = {
  regions: string[];
  surfaces: string[];
  covers: string[];
  amenities: string[];
  extras: string[];
};
export const courtSurface = (venue: Venue, sport: Sport) =>
  venue.courts.find(c=>c.sport===sport)?.surface || venue.surface;
export function matchesVenue(v: Venue, sport: Sport, f: VenueFilters) {
  return (
    v.sports.includes(sport) &&
    (!f.regions.length ||
      (v.regions?.length ? v.regions : [v.region]).some((region) =>
        f.regions.includes(region),
      )) &&
    matchingCourts(v, sport, f.surfaces, f.covers).length > 0 &&
    f.amenities.every((item) => v.amenities.includes(item)) &&
    f.extras.every((item) => v.extras.includes(item))
  );
}
export function clampPriceRange(
  range: [number, number] | null,
  bounds: [number, number],
): [number, number] {
  if (!range) return bounds;
  const low = Math.max(bounds[0], Math.min(range[0], bounds[1]));
  const high = Math.max(low, Math.min(range[1], bounds[1]));
  return [low, high];
}

export function matchingCourts(
  v: Venue,
  sport: Sport,
  surfaces: string[],
  covers: string[],
) {
  return v.courts.filter(
    (c) =>
      c.sport === sport &&
      (!surfaces.length || surfaces.includes(c.surface)) &&
      (!covers.length || (c.coverageKnown!==false&&covers.includes(c.indoor ? "indoor" : "outdoor"))),
  );
}
export type SlotWindow = { start: number; end: number };
export const minutesOf = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export function matchesSlotWindow(slot: Slot, window: SlotWindow | null) {
  return (
    !window ||
    (minutesOf(slot.time) >= window.start &&
      minutesOf(slot.time) + slot.duration <= window.end)
  );
}
export function clockLabel(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`.replace(
    /\d/g,
    (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)],
  );
}

/** Filtering decides eligibility and price; it does not hide other free times. */
export function summarizeSlots(
  slots: Slot[],
  window: SlotWindow | null,
  range: [number, number] | null,
) {
  const free = slots.filter((slot) => slot.available);
  const matching = free.filter(
    (slot) =>
      matchesSlotWindow(slot, window) &&
      (!range || (slot.price >= range[0] && slot.price <= range[1])),
  );
  const matchingTimes = new Set(matching.map((slot) => slot.time));
  const times = Array.from(
    new Map(free.map((slot) => [slot.time, slot])).values(),
  ).sort((a, b) => a.time.localeCompare(b.time));
  return {
    available: matching,
    times,
    matchingTimes,
    minimum: matching.length
      ? Math.min(...matching.map((slot) => slot.price))
      : 0,
  };
}

/** A handle left at a bound follows that bound when switching days. Custom limits stay intentional. */
export function adaptRangeToDay(
  range: [number, number] | null,
  previous: [number, number],
  next: [number, number],
): [number, number] | null {
  if (!range || next[1] <= next[0]) return null;
  const low = range[0] <= previous[0] ? next[0] : Math.max(next[0], range[0]);
  const high = range[1] >= previous[1] ? next[1] : Math.min(next[1], range[1]);
  if (low > high || low > next[1] || high < next[0]) return null;
  return low === next[0] && high === next[1] ? null : [low, high];
}
export function availabilitySummary(slots: Slot[]) {
  const free = slots.filter((s) => s.available);
  return {
    count: free.length,
    minimum: free.length ? Math.min(...free.map((s) => s.price)) : null,
    from: free.length ? Math.min(...free.map((s) => minutesOf(s.time))) : null,
    to: free.length
      ? Math.max(...free.map((s) => minutesOf(s.time) + s.duration))
      : null,
  };
}
