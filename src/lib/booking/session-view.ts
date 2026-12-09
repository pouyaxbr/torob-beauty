import type { ManagedSlot } from "./demo-inventory.ts";
import { minutesOf } from "./filters.ts";
export type SessionFilters = {
  states: string[];
  sources: string[];
  time: [number, number] | null;
  price: [number, number] | null;
};
export const emptySessionFilters: SessionFilters = {
  states: [],
  sources: [],
  time: null,
  price: null,
};
export function sessionEnd(slot: ManagedSlot) {
  return minutesOf(slot.time) + slot.duration;
}
export function sessionSummary(slots: ManagedSlot[]) {
  const free = slots.filter((slot) => slot.state === "open" && !slot.expired);
  return {
    count: free.length,
    minimum: free.length ? Math.min(...free.map((slot) => slot.price)) : null,
    from: free.length
      ? Math.min(...free.map((slot) => minutesOf(slot.time)))
      : null,
    to: free.length ? Math.max(...free.map(sessionEnd)) : null,
    ready: true,
  };
}
export function filterSessions(slots: ManagedSlot[], filters: SessionFilters) {
  return slots.filter(
    (slot) =>
      (!filters.states.length || filters.states.includes(slot.state)) &&
      (!filters.sources.length ||
        filters.sources.includes(slot.source ?? "")) &&
      (!filters.time ||
        (minutesOf(slot.time) >= filters.time[0] &&
          sessionEnd(slot) <= filters.time[1])) &&
      (!filters.price ||
        (slot.price >= filters.price[0] && slot.price <= filters.price[1])),
  );
}
