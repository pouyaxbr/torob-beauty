"use client";
import { serviceAvailable } from "../../lib/booking/mixin-model";
import { useState } from "react";
import {
  managedSlots,
  type DemoInventory,
  type ManagedSlot,
} from "../../lib/booking/demo-inventory";
import type { InventoryAction } from "../../lib/booking/inventory-actions";
import { price, type Venue } from "../../lib/booking/catalog";
import { todayTehran } from "../../lib/booking/calendar";
import { orderTotal, type Order } from "../../lib/booking/orders";
import { sessionSummary, sessionEnd } from "../../lib/booking/session-view";
import { minutesOf, clockLabel } from "../../lib/booking/filters";
import { Choice, NumberInput, StatusSwitch } from "./controls";
import { FormActions } from "./modal";
import BookingExtras from "./booking-extras";
import DateNavigation from "../discovery/date-navigation";
import { BeautyAppointmentGrid, BeautyCategoryPicker, BeautyServicePicker } from "../beauty/booking-options";
import { beautyResource, beautyResourceId, beautyServiceDuration } from "../../lib/beauty/appointments";
import { beautyServiceOptions, beautySetup } from "../../lib/beauty/mixin";
import { reservationExtraOptions } from "../../lib/beauty/nail-extras";

export default function ReservationEditor({
  slot,
  siblings = [],
  addToGroup,
  venue,
  data,
  pending,
  onSave,
  onClose,
  onCancel = onClose,
}: {
  slot: ManagedSlot & { date: string; courtId: string };
  siblings?: Order[];
  addToGroup?: string;
  venue: Venue;
  data: DemoInventory;
  pending: boolean;
  onSave: (action: InventoryAction, message: string) => Promise<boolean>;
  onClose: () => void;
  onCancel?: () => void;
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
  const online = slot.source === "online";
  const gatewayReceived = venue.beauty && online && slot.payment
    ? slot.payment.gatewayReceived ?? slot.payment.received
    : null;
  const [collected, setCollected] = useState(String(
    gatewayReceived === null ? 0 : (slot.payment?.received ?? 0) - gatewayReceived,
  ));
  const court = venue.courts.find(c => c.id === courtId);
  const oldResource = beautyResource(slot.courtId);
  const resource = beautyResource(courtId);
  const setup = beautySetup(venue.beauty);
  const activeResources = venue.courts.flatMap(c => {
    const item = (c.active !== false || c.id === slot.courtId) && beautyResource(c.id);
    return item ? [item] : [];
  });
  const beautyServices = beautyServiceOptions(setup.audiences || setup.audience)
    .filter(service => activeResources.some(item => item.serviceId === service.id))
    .map(service => ({
      ...service,
      ...beautyServiceDuration(venue,service.id,service.id===oldResource?.serviceId ? slot.duration : undefined),
    }))
    .filter(service=>service.duration || service.id===oldResource?.serviceId);
  const activeCategory = beautyServices.find(service=>service.id===resource?.serviceId)?.category;
  const specialists = setup.staff.filter(person => activeResources.some(item =>
    item.serviceId === resource?.serviceId && item.staffId === person.id,
  ));
  const sameDay = date === slot.date && courtId === slot.courtId;
  const originalKey = `${venue.id}/${slot.date}/${slot.courtId}`;
  const selectionData = resource && !addToGroup ? {...data,schedules:{...data.schedules,[originalKey]:(data.schedules[originalKey] || []).filter(s=>s.time!==slot.time)}} : data;
  function daySlots(day: string) {
    if (!court) return [];
    const available = managedSlots(selectionData, venue, day, court.sport, courtId)
      .filter(s => s.state === "open" && !s.expired && !siblings.some(other =>
        other.date === day && other.orderStatus !== "cancelled" &&
        minutesOf(s.time) < minutesOf(other.time) + other.duration &&
        minutesOf(other.time) < minutesOf(s.time) + s.duration,
      ));
    if (!addToGroup && day === slot.date && courtId === slot.courtId) {
      return [...available.filter(s => s.time !== slot.time), {...slot,state:"open" as const,available:true}]
        .sort((a,b)=>a.time.localeCompare(b.time));
    }
    return available;
  }
  const slots = daySlots(date);
  const selected = slots.find(s=>s.time===time);
  const sportServices = (venue.services ?? [])
    .filter(s => serviceAvailable(s) && (!s.courtIds?.length || s.courtIds.includes(courtId)))
    .map(s => ({ ...s, price: slot.extras?.find(e => e.id === s.id)?.price ?? s.price }));
  for (const previous of slot.extras ?? [])
    if (sameDay && !sportServices.some(s => s.id === previous.id))
      sportServices.push({ ...previous, enabled: true });
  const services = resource
    ? reservationExtraOptions(setup.nailExtras, resource.serviceId,
        resource.serviceId === oldResource?.serviceId ? slot.extras ?? [] : [])
    : sportServices;
  const selectedExtras = services
    .filter((s) => (extras[s.id] ?? 0) > 0)
    .map((s) => ({ id: s.id, quantity: extras[s.id] }));
  const total =
    (selected?.price ?? 0) +
    services.reduce((n, s) => n + s.price * (extras[s.id] ?? 0), 0) - (slot.discount?.amount ?? 0);
  const effectiveMode =
    mode === "paid" && Number(amount) !== total ? "partial" : mode;
  const received = gatewayReceived !== null
    ? gatewayReceived + Number(collected)
    : online
    ? (slot.payment?.received ?? null)
    : mode === "unknown"
      ? null
      : mode === "paid"
        ? Number(amount)
        : mode === "unpaid"
          ? 0
          : Number(amount);
  const financialError =
    gatewayReceived !== null && total < gatewayReceived
      ? "مبلغ جدید کمتر از پرداخت درگاه است؛ ابتدا بازگشت وجه را هماهنگ کن."
      : online && gatewayReceived === null && total !== orderTotal(slot)
      ? "تغییر مبلغ رزرو اینترنتی به تسویه با درگاه نیاز دارد؛ در این نمونه فعال نیست."
      : received !== null &&
          (!Number.isSafeInteger(received) ||
            received < (gatewayReceived ?? 0) ||
            received > total ||
            (!online && effectiveMode === "partial" &&
              (!amount || received === 0 || received === total)))
        ? "مبلغ دریافتی را با مبلغ رزرو تطبیق بده."
        : mode === "unknown" && (slot.payment?.received ?? 0) > 0
          ? "دریافتی ثبت شده را نمی توان نامشخص کرد."
          : "";
  function pickResource(next: string) {
    if (next === courtId) return;
    if (beautyResource(next)?.serviceId !== resource?.serviceId || !resource) setExtras({});
    setCourtId(next);
    setTime("");
  }

  return (
    <form
      className="mx-order-detail-form mx-manual-booking mx-reservation-editor"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!selected || financialError || pending) return;
        const saved = await onSave(
          addToGroup ? {
            type: "append-booking-item", venueId: venue.id, groupId: addToGroup,
            target: {date,courtId,time}, extras: selectedExtras, received,
          } : {
            type: "edit-reservation",
            venueId: venue.id,
            date: slot.date,
            courtId: slot.courtId,
            time: slot.time,
            orderNumber: slot.orderNumber,
            target: { date, courtId, time },
            customer,
            extras: selectedExtras,
            received,
          },
          addToGroup ? "نوبت به سفارش اضافه شد." : "رزرو ویرایش شد.",
        );
        if (saved) onClose();
      }}
    >
      {!addToGroup && <section className="mx-order-section">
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
      </section>}
      <section className="mx-order-section">
        {resource ? (
          <>
            <BeautyCategoryPicker selected={activeCategory} available={beautyServices.map(service=>service.category)}
              onSelect={category=>{
                if (category===activeCategory) return;
                const service = beautyServices.find(item=>item.category===category);
                const next = activeResources.find(item=>item.serviceId===service?.id);
                if (next) pickResource(beautyResourceId(next.staffId,next.serviceId));
              }}/>
            <BeautyServicePicker services={beautyServices.filter(service=>service.category===activeCategory)} selected={resource.serviceId} onSelect={serviceId=>{
              const next = activeResources.find(item=>item.serviceId===serviceId && item.staffId===resource.staffId)
                ?? activeResources.find(item=>item.serviceId===serviceId);
              if (next) pickResource(beautyResourceId(next.staffId,next.serviceId));
            }}/>
            <div className="mx-reservation-specialists">
              <h3>انتخاب متخصص</h3>
              <div className="mx-choice-list">
                {specialists.map(person=><Choice key={person.id} selected={resource.staffId===person.id}
                  onClick={()=>pickResource(beautyResourceId(person.id,resource.serviceId))}>{person.name}</Choice>)}
              </div>
            </div>
          </>
        ) : (
          <>
            <h3>زمین</h3>
            <div className="mx-choice-list">
              {venue.courts.map(c=><Choice key={c.id} selected={courtId===c.id} onClick={()=>pickResource(c.id)}>{c.name}</Choice>)}
            </div>
          </>
        )}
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
        {resource ? <BeautyAppointmentGrid slots={slots.map(s=>({id:s.time,time:s.time,price:s.price,available:true}))}
          selected={time} onSelect={setTime}/> : <>
          <div className="mx-reservation-times">
            {slots.map(s=><Choice key={s.time} selected={s.time===time} onClick={()=>setTime(s.time)}>
              <span><strong>{clockLabel(minutesOf(s.time))} - {clockLabel(sessionEnd(s))}</strong><small>{price(s.price)}</small></span>
            </Choice>)}
          </div>
          {!slots.length && <p className="mx-muted">برای این روز سانس آزادی نداریم.</p>}
        </>}
      </section>
      <BookingExtras
        kind={resource ? "beauty" : "sport"}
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
            <dt>دریافتی پس از ذخیره</dt>
            <dd>{received !== null ? price(received) : "نامشخص"}</dd>
          </div>
          <div>
            <dt>مانده پرداخت</dt>
            <dd>{selected && received !== null && !financialError ? price(total - received) : "نامشخص"}</dd>
          </div>
        </dl>
        {gatewayReceived !== null ? (
          <>
            <p className="mx-muted">پرداخت ثبت‌شدهٔ درگاه {price(gatewayReceived)}</p>
            {(total > gatewayReceived || Number(collected) > 0) && <label>
              دریافتی جدا از درگاه (تومان)
              <NumberInput value={collected} onValue={setCollected}/>
            </label>}
          </>
        ) : online ? (
          <p className="mx-muted">پرداخت این رزرو از درگاه ثبت شده است.</p>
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
        label={addToGroup ? "افزودن نوبت" : "ذخیره رزرو"}
        pending={pending}
        disabled={!selected || !!financialError}
        onCancel={onCancel}
      />
    </form>
  );
}
