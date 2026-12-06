import type { ManagedSlot, DemoInventory } from "./demo-inventory.ts";
export type Order = ManagedSlot & { date: string; courtId: string };
export const orderTotal = (slot: ManagedSlot) =>
  slot.price +
  (slot.extras ?? []).reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  ) - (slot.discount?.amount ?? 0);
export function paymentStatus(slot: ManagedSlot) {
  if (!slot.payment) return "unknown";
  if (slot.payment.received === orderTotal(slot)) return "paid";
  return slot.payment.received === 0 ? "unpaid" : "partial";
}
export const paymentLabels: Record<string, string> = {
  unknown: "پرداخت نامشخص",
  paid: "تسویه شده",
  unpaid: "پرداخت نشده",
  partial: "پرداخت ناقص",
};
export const sourceLabels: Record<string, string> = {
  phone: "تلفنی",
  onsite: "حضوری",
  online: "اینترنتی",
};
export type OrderFilters = {
  courts: string[];
  sources: string[];
  payments: string[];
  from: string;
  to: string;
  extras: string[];
  amount: [number, number] | null;
};
export const emptyOrderFilters: OrderFilters = {
  courts: [],
  sources: [],
  payments: [],
  from: "",
  to: "",
  extras: [],
  amount: null,
};
export function venueOrders(data: DemoInventory, venueId: string): Order[] {
  const active = Object.entries(data.schedules)
    .filter(([key]) => key.startsWith(venueId + "/"))
    .flatMap(([key, slots]) => {
      const [, date, courtId] = key.split("/");
      return slots
        .filter((s) => s.state === "reserved")
        .map((s) => ({ ...s, date, courtId }));
    });
  return [
    ...active,
    ...(data.archivedOrders ?? []).filter((o) => o.venueId === venueId),
  ];
}
export function filterOrders(rows: Order[], filters: OrderFilters, query = "") {
  const term = query
    .trim()
    .toLocaleLowerCase()
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  return rows.filter(
    (s) =>
      (!filters.courts.length || filters.courts.includes(s.courtId)) &&
      (!filters.sources.length ||
        filters.sources.includes(s.source ?? "unknown")) &&
      (!filters.payments.length ||
        filters.payments.includes(paymentStatus(s))) &&
      (!filters.from || s.date >= filters.from) &&
      (!filters.to || s.date <= filters.to) &&
      (!filters.extras.length ||
        s.extras?.some((item) => filters.extras.includes(item.name))) &&
      (!filters.amount ||
        (orderTotal(s) >= filters.amount[0] &&
          orderTotal(s) <= filters.amount[1])) &&
      (!term ||
        `${s.customer?.firstName ?? ""} ${s.customer?.lastName ?? ""} ${s.customer?.phone ?? ""} ${s.courtName ?? ""} ${s.orderNumber ?? ""}`
          .toLocaleLowerCase()
          .includes(term)),
  );
}

// The inventory store serializes allocation with the reservation transaction.
export function lastOrderSequence(data: DemoInventory) {
  return Object.values(data.schedules)
    .flat()
    .reduce(
      (last, slot) => {
        const match = /^MX(\d{8,})$/.exec(slot.orderNumber ?? "");
        return match ? Math.max(last, Number(match[1])) : last;
      },
      Number.isSafeInteger(data.orderSequence) ? data.orderSequence! : 0,
    );
}
export function formatOrderNumber(sequence: number) {
  if (!Number.isSafeInteger(sequence) || sequence < 1)
    throw Error("شماره سفارش قابل ایجاد نیست.");
  return "MX" + String(sequence).padStart(8, "0");
}
export function backfillOrderNumbers(data: DemoInventory): DemoInventory {
  let sequence = lastOrderSequence(data);
  let changed = sequence !== (data.orderSequence ?? 0);
  const schedules = Object.fromEntries(
    Object.entries(data.schedules)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, slots]) => [
        key,
        slots.map((slot) => {
          if (slot.state !== "reserved" || slot.fixture || slot.orderNumber)
            return slot;
          changed = true;
          return { ...slot, orderNumber: formatOrderNumber(++sequence) };
        }),
      ]),
  );
  return changed ? { ...data, orderSequence: sequence, schedules } : data;
}
