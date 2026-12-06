"use client";
import { serviceAvailable } from "../../lib/sport/mixin-model";
import { useState } from "react";
import {
  managedSlots,
  type DemoInventory,
  type ManagedSlot,
} from "../../lib/sport/demo-inventory";
import type { InventoryAction } from "../../lib/sport/inventory-actions";
import { price, type Venue } from "../../lib/sport/catalog";
import { todayTehran } from "../../lib/sport/club-calendar";
import { orderTotal } from "../../lib/sport/orders";
import { sessionSummary, sessionEnd } from "../../lib/sport/session-view";
import { minutesOf, clockLabel } from "../../lib/sport/filters";
import { Choice, NumberInput, StatusSwitch } from "./controls";
import { FormActions } from "./modal";
import BookingExtras from "./booking-extras";
import DateNavigation from "../sport/date-navigation";
export default function ReservationEditor({
  slot,
  venue,
  data,
  pending,
  onSave,
  onClose,
}: {
  slot: ManagedSlot & { date: string; courtId: string };
  venue: Venue;
  data: DemoInventory;
  pending: boolean;
  onSave: (action: InventoryAction, message: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const [customer, setCustomer] = useState(
    slot.customer ?? { firstName: "", lastName: "", phone: "" },
  );
  const [date, setDate] = useState(slot.date),
    [courtId, setCourtId] = useState(slot.courtId),
    [time, setTime] = useState(slot.time);
  const [extras, setExtras] = useState<Record<string, number>>(
    Object.fromEntries((slot.extras ?? []).map((s) => [s.id, s.quantity])),
  );
  const [mode, setMode] = useState(
    !slot.payment
      ? "unknown"
      : slot.payment.received === 0
        ? "unpaid"
        : slot.payment.received === orderTotal(slot)
          ? "paid"
          : "partial",
  );
  const [amount, setAmount] = useState(String(slot.payment?.received ?? ""));
  const court = venue.courts.find((c) => c.id === courtId)!;
  const sameDay = date === slot.date && courtId === slot.courtId;
  const selectionData = venue.beauty ? {...data,schedules:{...data.schedules,[`${venue.id}/${slot.date}/${slot.courtId}`]:(data.schedules[`${venue.id}/${slot.date}/${slot.courtId}`] || []).filter(s=>s.time!==slot.time)}} : data;
  const daySlots = (day: string) => {
    const available=managedSlots(selectionData, venue, day, court.sport, courtId).filter(s=>(s.state==="open" && !s.expired) || (day===slot.date && courtId===slot.courtId && s.time===slot.time));
    if(day===slot.date && courtId===slot.courtId && !available.some(s=>s.time===slot.time))available.push({...slot,state:"open",available:true});
    return available.sort((a,b)=>a.time.localeCompare(b.time));
  };
  const slots = daySlots(date).map(s=>date===slot.date&&courtId===slot.courtId&&s.time===slot.time ? {...slot,state:"open" as const} : s),
    selected = slots.find((s) => s.time === time);
  const services = (venue.services ?? [])
    .filter(
      (s) => serviceAvailable(s) && (!s.courtIds?.length || s.courtIds.includes(courtId)),
    )
    .map((s) => ({
      ...s,
      price: slot.extras?.find((e) => e.id === s.id)?.price ?? s.price,
    }));
  for (const previous of slot.extras ?? [])
    if (sameDay && !services.some((s) => s.id === previous.id))
      services.push({ ...previous, enabled: true });
  const selectedExtras = services
    .filter((s) => (extras[s.id] ?? 0) > 0)
    .map((s) => ({ id: s.id, quantity: extras[s.id] }));
  const total =
    (selected?.price ?? 0) +
    services.reduce((n, s) => n + s.price * (extras[s.id] ?? 0), 0) - (slot.discount?.amount ?? 0);
  const online = slot.source === "online";
  const effectiveMode =
    mode === "paid" && Number(amount) !== total ? "partial" : mode;
  const received = online
    ? (slot.payment?.received ?? null)
    : mode === "unknown"
      ? null
      : mode === "paid"
        ? Number(amount)
        : mode === "unpaid"
          ? 0
          : Number(amount);
  const financialError =
    online && total !== orderTotal(slot)
      ? "تغییر مبلغ رزرو اینترنتی به تسویه با درگاه نیاز دارد؛ در این نمونه فعال نیست."
      : received !== null &&
          (!Number.isSafeInteger(received) ||
            received < 0 ||
            received > total ||
            (effectiveMode === "partial" &&
              (!amount || received === 0 || received === total)))
        ? "مبلغ دریافتی را با مبلغ رزرو تطبیق بده."
        : mode === "unknown" && (slot.payment?.received ?? 0) > 0
          ? "دریافتی ثبت شده را نمی توان نامشخص کرد."
          : "";
  return (
    <form
      className="mx-order-detail-form mx-manual-booking mx-reservation-editor"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!selected || financialError || pending) return;
        const saved = await onSave(
          {
            type: "edit-reservation",
            venueId: venue.id,
            date: slot.date,
            courtId: slot.courtId,
            time: slot.time,
            target: { date, courtId, time },
            customer,
            extras: selectedExtras,
            received,
          },
          "رزرو ویرایش شد.",
        );
        if (saved) onClose();
      }}
    >
      <section className="mx-order-section">
        <h3>اطلاعات رزروکننده</h3>
        <div className="mx-form-grid">
          <label>
            نام
            <input
              required
              maxLength={50}
              value={customer.firstName}
              onChange={(e) =>
                setCustomer({ ...customer, firstName: e.target.value })
              }
            />
          </label>
          <label>
            نام خانوادگی
            <input
              required
              maxLength={70}
              value={customer.lastName}
              onChange={(e) =>
                setCustomer({ ...customer, lastName: e.target.value })
              }
            />
          </label>
          <label className="mx-form-full">
            شماره موبایل
            <input
              required
              type="tel"
              inputMode="tel"
              value={customer.phone}
              onChange={(e) =>
                setCustomer({ ...customer, phone: e.target.value })
              }
            />
          </label>
        </div>
      </section>
      <section className="mx-order-section">
        <h3>خدمت و متخصص</h3>
        <div className="mx-choice-list">
          {venue.courts.map((c) => (
            <Choice
              key={c.id}
              selected={courtId === c.id}
              onClick={() => {
                setCourtId(c.id);
                setTime("");
                setExtras({});
              }}
            >
              {c.name}
            </Choice>
          ))}
        </div>
        <DateNavigation
          slotLabel={venue.beauty ? "نوبت" : "سانس"}
          maxDate={new Date(Date.parse(todayTehran()+"T12:00:00Z")+(venue.bookingWindowDays || 14)*86400000).toISOString().slice(0,10)}
          value={date}
          today={slot.date < todayTehran() ? slot.date : todayTehran()}
          onChange={(day) => {
            setDate(day);
            setTime("");
          }}
          summaryForDate={(day) => sessionSummary(daySlots(day))}
        />
        <div className="mx-reservation-times">
          {slots.map((s) => (
            <Choice
              key={s.time}
              selected={s.time === time}
              onClick={() => setTime(s.time)}
            >
              <span>
                <strong>
                  {clockLabel(minutesOf(s.time))}{!venue.beauty && <> - {clockLabel(sessionEnd(s))}</>}
                </strong>
                <small>{price(s.price)}</small>
              </span>
            </Choice>
          ))}
        </div>
        {!slots.length && (
          <p className="mx-muted">برای این روز نوبت آزادی نداریم.</p>
        )}
      </section>
      <BookingExtras
        services={services}
        value={extras}
        onChange={setExtras}
        disabled={pending}
      />
      <section className="mx-order-section">
        <h3>وضعیت پرداخت</h3>
        <dl className="mx-order-totals">
          <div>
            <dt>مبلغ کل رزرو</dt>
            <dd>{selected ? price(total) : "نوبت را انتخاب کن"}</dd>
          </div>
          <div>
            <dt>دریافتی ثبت شده</dt>
            <dd>{slot.payment ? price(slot.payment.received) : "ثبت نشده"}</dd>
          </div>
        </dl>
        {online ? (
          <p className="mx-muted">
            پرداخت اینترنتی از درگاه دریافت می شود و دستی تغییر نمی کند.
          </p>
        ) : (
          <>
            <StatusSwitch
              label="وضعیت پرداخت"
              value={effectiveMode}
              disabled={pending}
              onChange={(value) => {
                setMode(value);
                if (value === "paid") setAmount(String(total));
              }}
              options={[
                { id: "unknown", label: "نامشخص", tone: "neutral" },
                { id: "unpaid", label: "پرداخت نشده", tone: "danger" },
                { id: "partial", label: "ناقص", tone: "warning" },
                { id: "paid", label: "تسویه شده", tone: "success" },
              ]}
            />
            {effectiveMode === "partial" && (
              <label>
                مبلغ کل دریافت شده (تومان)
                <NumberInput required value={amount} onValue={setAmount} />
              </label>
            )}
          </>
        )}
        {financialError && (
          <p className="mx-reservation-warning" role="alert">
            {financialError}
          </p>
        )}
      </section>
      <FormActions
        label="ذخیره رزرو"
        pending={pending}
        disabled={!selected || !!financialError}
        onCancel={onClose}
      />
    </form>
  );
}
