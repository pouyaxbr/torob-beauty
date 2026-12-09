"use client";
import {beautyResource} from "../../lib/beauty/appointments";
import {beautyServiceOptions,beautySetup} from "../../lib/beauty/mixin";
import { useState } from "react";
import type { Venue } from "../../lib/booking/catalog";
import { number, price, shiftDate } from "../../lib/booking/catalog";
import type { ManagedSlot } from "../../lib/booking/demo-inventory";
import { minutesOf, clockLabel } from "../../lib/booking/filters";
import {
  emptySessionFilters,
  filterSessions,
  sessionEnd,
  type SessionFilters,
} from "../../lib/booking/session-view";
import { sourceLabels } from "../../lib/booking/orders";
import type { DayAvailability } from "../discovery/date-picker";
import DateNavigation from "../discovery/date-navigation";
import PriceRange from "../discovery/price-range";
import Icon from "../discovery/icon";
import Modal from "./modal";
import { Choice } from "./controls";
const stateLabels: Record<string, string> = {
  open: "آزاد",
  reserved: "رزرو شده",
  closed: "بسته",
};
export default function SessionList({
  venue,
  court,
  date,
  minimumDate,
  slots,
  summaryForDate,
  onCourt,
  onDate,
  onBook,
  onEdit,
  onBlock,
  onReopen,
  onCancel,
  onAdd,beautyServiceId="",beautyStaffIds=[],onBeautySelection,onViewBooking,
}: {
  venue: Venue;
  court: Venue["courts"][number];
  date: string;
  minimumDate: string;
  slots: ManagedSlot[];
  summaryForDate: (date: string) => DayAvailability;
  onCourt: (id: string) => void;
  onDate: (date: string) => void;
  onBook: (slot: ManagedSlot) => void;
  onEdit: (slot: ManagedSlot) => void;
  onBlock: (slot: ManagedSlot) => void;
  onReopen: (slot: ManagedSlot) => void;
  onCancel: (slot: ManagedSlot) => void;
  onAdd?: () => void;
  beautyServiceId?:string;beautyStaffIds?:string[];onBeautySelection?:(serviceId:string,staffIds:string[])=>void;onViewBooking?:(slot:ManagedSlot)=>void;
}) {
  const [courtOpen, setCourtOpen] = useState(false),
    [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState<SessionFilters>(emptySessionFilters),
    [draft, setDraft] = useState<SessionFilters>(emptySessionFilters);
  const setup=beautySetup(venue.beauty),options=beautyServiceOptions(setup.audiences||setup.audience).filter(s=>setup.serviceIds.includes(s.id));
  const [draftService,setDraftService]=useState(''),[draftStaff,setDraftStaff]=useState<string[]>([]);
  const filtered=filterSessions(slots,filters);
  const rows=filtered.sort((a,b)=>a.time.localeCompare(b.time));
  const openSelection=()=>{setDraftService(beautyServiceId);setDraftStaff(beautyStaffIds);setCourtOpen(true);};
  const priceBounds: [number, number] = slots.length
    ? [
        Math.min(...slots.map((slot) => slot.price)),
        Math.max(...slots.map((slot) => slot.price)),
      ]
    : [0, 0];
  const stops = [
    ...new Set(
      slots.flatMap((slot) => [minutesOf(slot.time), sessionEnd(slot)]),
    ),
  ].sort((a, b) => a - b);
  const timeBounds: [number, number] = stops.length
    ? [stops[0], stops[stops.length - 1]]
    : [0, 0];
  const chips: { key: keyof SessionFilters; label: string }[] = [];
  if (filters.states.length)
    chips.push({
      key: "states",
      label:
        "وضعیت: " +
        filters.states.map((state) => stateLabels[state]).join("، "),
    });
  if (filters.sources.length)
    chips.push({
      key: "sources",
      label:
        "روش رزرو: " +
        filters.sources.map((source) => sourceLabels[source]).join("، "),
    });
  if (filters.time)
    chips.push({
      key: "time",
      label:
        "ساعت: " +
        clockLabel(filters.time[0]) +
        " تا " +
        clockLabel(filters.time[1]),
    });
  if (filters.price)
    chips.push({
      key: "price",
      label:
        "قیمت: " + price(filters.price[0]) + " تا " + price(filters.price[1]),
    });
  function toggle(key: "states" | "sources", value: string) {
    setDraft({
      ...draft,
      [key]: draft[key].includes(value)
        ? draft[key].filter((item) => item !== value)
        : [...draft[key], value],
    });
  }
  return (
    <>
      <section className="mx-module mx-session-panel">
        <div className="mx-panel-title mx-module-count-title">
          <h2>نوبت های سالن</h2>
          <span className="mx-badge">{number(rows.length)} نوبت</span>
        </div>
        <div className="mx-session-toolbar">
          <button
            className="mx-outline mx-session-court-trigger"
            onClick={openSelection}
            aria-label="انتخاب خدمت و متخصص"
          >
            <Icon name={venue.beauty ? "user" : "field"} size={19} />
            <span className="mx-session-selection-label">{venue.beauty?(options.find(s=>s.id===beautyServiceId)?.label||'انتخاب نوع خدمت')+(beautyServiceId?' - '+(beautyStaffIds.length===1?setup.staff.find(p=>p.id===beautyStaffIds[0])?.name:beautyStaffIds.length?number(beautyStaffIds.length)+' متخصص':'همه متخصصان'):''):court.name}</span>
            <Icon
              name="chevron"
              size={16}
              style={{ transform: "rotate(90deg)" }}
            />
          </button>
          <div className="mx-session-day">
            <DateNavigation
              slotLabel={venue.beauty ? "نوبت" : "سانس"}
              value={date}
              today={minimumDate}
              maxDate={shiftDate(new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Tehran"}).format(new Date()),venue.bookingWindowDays || 14)}
              summaryForDate={summaryForDate}
              onChange={(day) => {
                setFilters({ ...filters, time: null, price: null });
                onDate(day);
              }}
            />
          </div>
          <button
            className={"filter-button " + (chips.length ? "active" : "")}
            onClick={() => {
              setDraft(filters);
              setFiltersOpen(true);
            }}
          >
            <Icon name="filter" size={18} />
            فیلترها{!!chips.length && <b>{number(chips.length)}</b>}
          </button>
        </div>
        {!!chips.length && (
          <div className="mx-order-filter-chips">
            {chips.map((chip) => (
              <button
                key={chip.key}
                className="selected-filter"
                onClick={() =>
                  setFilters({
                    ...filters,
                    [chip.key]: emptySessionFilters[chip.key],
                  })
                }
              >
                {chip.label}
                <Icon name="close" size={14} />
              </button>
            ))}
            <button
              className="text-button"
              onClick={() => setFilters(emptySessionFilters)}
            >
              پاک کردن فیلترها
            </button>
          </div>
        )}
        {rows.length ? (
          <div
            className="mx-session-list"
            role="table"
            aria-label="نوبت های سالن"
          >
            <div className="mx-session-columns" role="row">
              <span role="columnheader">زمان نوبت</span>
              <span role="columnheader">قیمت خدمت</span>
              <span role="columnheader">وضعیت</span>
              <span role="columnheader">عملیات</span>
            </div>
            {rows.map((slot) => (
              <div className="mx-session-row" role="row" key={(slot.courtId||court.id)+slot.time}>
                <div className="mx-session-time" role="cell">
                  <strong dir="ltr">
                    {clockLabel(minutesOf(slot.time))}{!venue.beauty && <> - {clockLabel(sessionEnd(slot))}</>}
                  </strong>
                  {venue.beauty&&<small>{setup.staff.find(p=>p.id===beautyResource(slot.courtId||court.id)?.staffId)?.name}</small>}
                  {!venue.beauty && <small>({number(slot.duration)} دقیقه)</small>}
                </div>
                <div className="mx-session-price" role="cell">
                  <span>قیمت خدمت</span>
                  <strong>{price(slot.price)}</strong>
                </div>
                <div className="mx-session-status" role="cell">
                  <span className={"mx-badge mx-slot-tag " + slot.state}>
                    {slot.busy ? "مشغول" : slot.expired && slot.state==="open" ? "زمان گذشته" : stateLabels[slot.state]}
                  </span>
                  {slot.state === "reserved" && (
                    <small>{sourceLabels[slot.source ?? ""] || ""}</small>
                  )}
                </div>
                <div className="mx-session-actions" role="cell">
                  {slot.state === "open" ? (
                    <>
                      <button
                        className="mixin-primary"
                        disabled={court.active === false || slot.expired}
                        title={court.active === false ? "زمین غیرفعال است" : undefined}
                        onClick={() => onBook(slot)}
                        aria-label={
                          "ثبت رزرو " + clockLabel(minutesOf(slot.time))
                        }
                      >
                        <Icon name="plus" size={17} />
                        ثبت رزرو
                      </button>
                      <button
                        className="mx-outline mx-session-icon-action mx-session-danger"
                        onClick={() => onBlock(slot)}
                        aria-label={
                          "بستن نوبت " + clockLabel(minutesOf(slot.time))
                        }
                        title="بستن نوبت"
                      >
                        <Icon name="lock" size={18} />
                      </button>
                    </>
                  ) : slot.busy ? (<button type="button" className="mx-outline" onClick={()=>onViewBooking?.(slot)}><Icon name="orders" size={17}/>مشاهده رزرو</button>) : slot.fixture ? (
                    <span className="mx-muted">رزرو نمونه</span>
                  ) : slot.state === "closed" ? (
                    <button
                      className="mx-outline"
                      onClick={() => onReopen(slot)}
                    >
                      <Icon name="check" size={17} />
                      باز کردن
                    </button>
                  ) : (
                    <>
                      <button
                        className="mx-outline mx-session-edit-action"
                        onClick={() => onEdit(slot)}
                        aria-label={
                          "ویرایش رزرو " + clockLabel(minutesOf(slot.time))
                        }
                      >
                        <Icon name="edit" size={18} />
                        ویرایش
                      </button>
                      <button
                        className="mx-outline mx-session-icon-action mx-session-danger"
                        aria-label={
                          "لغو رزرو " + clockLabel(minutesOf(slot.time))
                        }
                        title="لغو رزرو"
                        onClick={() => onCancel(slot)}
                      >
                        <Icon name="close" size={17} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="mixin-panel mx-empty">
            <Icon name="calendar" size={38} />
            <h3>
              {venue.beauty&&!beautyServiceId ? "اول نوع خدمت را انتخاب کن" : slots.length
                ? "نوبتی با این فیلترها پیدا نشد"
                : "برای این روز نوبتی تعریف نشده"}
            </h3>
            {venue.beauty&&!beautyServiceId&&<><p>بعد از انتخاب خدمت، نوبت‌های متخصصان آن را می‌بینی.</p><button type="button" className="mixin-primary" onClick={openSelection}><Icon name="services" size={18}/>انتخاب خدمت</button></>}
            {slots.length > 0 && (
              <button
                className="mx-outline"
                onClick={() => setFilters(emptySessionFilters)}
              >
                پاک کردن فیلترها
              </button>
            )}
          </div>
        )}
        {onAdd && (
          <div className="mx-form-actions">
            <button className="mixin-primary" onClick={onAdd}>
              <Icon name="plus" size={17} />
              افزودن نوبت
            </button>
          </div>
        )}
      </section>
      <Modal
        open={courtOpen}
        title="انتخاب خدمت و متخصص"
        onClose={() => setCourtOpen(false)}
      >
        {venue.beauty?<div className="mx-session-selection"><section><h3>نوع خدمت</h3><div className="mx-choice-row">{options.map(s=><Choice key={s.id} selected={draftService===s.id} onClick={()=>{setDraftService(s.id);setDraftStaff([]);}}>{s.label}</Choice>)}</div></section>{draftService&&<section><h3>متخصصان <small>(اختیاری)</small></h3><p className="mx-muted">اگر کسی را انتخاب نکنی، نوبت‌های همه متخصصان این خدمت نمایش داده می‌شوند.</p><div className="mx-choice-row">{setup.staff.filter(p=>venue.courts.some(c=>{const r=beautyResource(c.id);return r?.serviceId===draftService&&r.staffId===p.id;})).map(p=><Choice key={p.id} selected={draftStaff.includes(p.id)} onClick={()=>setDraftStaff(draftStaff.includes(p.id)?draftStaff.filter(id=>id!==p.id):[...draftStaff,p.id])}>{p.name}</Choice>)}</div></section>}<button type="button" className="mixin-primary" disabled={!draftService} onClick={()=>{onBeautySelection?.(draftService,draftStaff);setFilters(emptySessionFilters);setCourtOpen(false);}}><Icon name="check" size={18}/>نمایش نوبت‌ها</button></div>:        <div className="filter-chip-group">
          {venue.courts.map((item) => (
            <Choice
              key={item.id}
              selected={court.id === item.id}
              onClick={() => {
                onCourt(item.id);
                setFilters(emptySessionFilters);
                setCourtOpen(false);
              }}
            >
              {item.name}
            </Choice>
          ))}
        </div>}
      </Modal>
      <Modal
        open={filtersOpen}
        title="فیلتر نوبت ها"
        onClose={() => setFiltersOpen(false)}
      >
        <div className="filter-content mx-order-filters-content">
          <h3>وضعیت نوبت</h3>
          <div className="filter-chip-group">
            {Object.entries(stateLabels).map(([key, label]) => (
              <Choice
                key={key}
                selected={draft.states.includes(key)}
                onClick={() => toggle("states", key)}
              >
                {label}
              </Choice>
            ))}
          </div>
          <h3>روش رزرو</h3>
          <div className="filter-chip-group">
            {Object.entries(sourceLabels).map(([key, label]) => (
              <Choice
                key={key}
                selected={draft.sources.includes(key)}
                onClick={() => toggle("sources", key)}
              >
                {label}
              </Choice>
            ))}
          </div>
          <h3>ساعت نوبت</h3>
          {stops.length ? (
            <PriceRange
              bounds={timeBounds}
              value={draft.time ?? timeBounds}
              format={clockLabel}
              fromLabel="از ساعت"
              labels={["شروع نوبت", "پایان نوبت"]}
              stops={stops}
              minimumSteps={1}
              onChange={(value) =>
                setDraft({
                  ...draft,
                  time:
                    value[0] === timeBounds[0] && value[1] === timeBounds[1]
                      ? null
                      : value,
                })
              }
            />
          ) : (
            <p className="mx-muted">برای این روز نوبتی نداریم.</p>
          )}
          <h3>قیمت خدمت</h3>
          {slots.length ? (
            <PriceRange
              bounds={priceBounds}
              labels={["حداقل قیمت خدمت", "حداکثر قیمت خدمت"]}
              value={draft.price ?? priceBounds}
              onChange={(value) =>
                setDraft({
                  ...draft,
                  price:
                    value[0] === priceBounds[0] && value[1] === priceBounds[1]
                      ? null
                      : value,
                })
              }
            />
          ) : (
            <p className="mx-muted">برای این روز قیمتی ثبت نشده.</p>
          )}
        </div>
        <div className="mx-form-actions mx-dialog-actions">
          <button
            className="mixin-primary"
            onClick={() => {
              setFilters(draft);
              setFiltersOpen(false);
            }}
          >
            <Icon name="check" size={17} />
            اعمال فیلتر
          </button>
          <button
            className="mx-outline"
            onClick={() => setDraft(emptySessionFilters)}
          >
            پاک کردن
          </button>
        </div>
      </Modal>
    </>
  );
}
