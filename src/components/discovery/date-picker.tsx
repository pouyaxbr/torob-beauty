"use client";
import { useEffect, useRef, useState, useId } from "react";
import Icon from "./icon";
import { SummarySkeleton } from "./loading";
import { clockLabel } from "../../lib/booking/filters";
import { price } from "../../lib/booking/catalog";
export type DayAvailability = {
  count: number;
  minimum: number | null;
  from: number | null;
  to: number | null;
  ready?: boolean;
};
import {
  calendarMonth,
  dateLabel,
  number,
  persianDate,
  shiftDate,
} from "../../lib/booking/catalog";
export default function DatePicker({
  value,
  today,
  onChange,
  summaryForDate,
  compact = false,
  maxDate,
  allowNoEnd = false,
  noEndSelected = false,
  onNoEnd,
  triggerLabel,
  slotLabel = "سانس",
}: {
  value: string;
  today: string;
  onChange: (value: string) => void;
  summaryForDate?: (date: string) => DayAvailability;
  compact?: boolean;
  maxDate?: string;
  allowNoEnd?: boolean;
  noEndSelected?: boolean;
  onNoEnd?: () => void;
  triggerLabel?: string;
  slotLabel?: string;
}) {
  const displayValue = value < today || (maxDate && value > maxDate) ? today : value;
  const dialog = useRef<HTMLDialogElement>(null),
    [month, setMonth] = useState(displayValue);
  const [draft, setDraft] = useState(displayValue);
  const [draftNoEnd,setDraftNoEnd]=useState(noEndSelected);
  const titleId = useId();
  const summary = draft >= today ? summaryForDate?.(draft) : undefined;
  const days = calendarMonth(month);
  useEffect(() => {
    setMonth(displayValue);
    setDraft(displayValue);
  }, [displayValue]);
  function choose(key: string) {
    setDraftNoEnd(false);
    setDraft(key);
  }
  return (
    <>
      <button
        type="button"
        className="date-trigger"
        aria-label={noEndSelected ? "بدون تاریخ پایان" : triggerLabel || dateLabel(displayValue)}
        onClick={() => {
          setMonth(displayValue);
          setDraft(displayValue);
          setDraftNoEnd(noEndSelected);
          dialog.current?.showModal();
        }}
      >
        <Icon name="calendar" />
        <span>{noEndSelected ? <span className="date-short-label">بدون تاریخ پایان</span> : triggerLabel ? <span className="date-short-label">{triggerLabel}</span> : <>
          {!compact && <span className="date-weekday">{dateLabel(displayValue).replace(dateLabel(displayValue,false),"").trim()}</span>}{" "}<span className="date-short-label">{dateLabel(displayValue,false)}</span><small>انتخاب از تقویم</small>
        </>}</span>
        <Icon name="arrow" size={18} className="calendar-open-arrow" />
      </button>
      <dialog
        ref={dialog}
        className="discovery-dialog calendar-dialog"
        aria-labelledby={titleId}
        onCancel={e=>e.stopPropagation()}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <div className="dialog-title">
          <h2 id={titleId}>انتخاب تاریخ</h2>
          <button
            type="button"
            className="icon-button"
            onClick={() => dialog.current?.close()}
            aria-label="بستن تقویم"
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="month-title">
          <button
            type="button"
            className="icon-button"
            aria-label="ماه قبل"
            disabled={calendarMonth(today).start >= days.start}
            onClick={() => setMonth(shiftDate(days.start, -1))}
          >
            <Icon name="chevron" size={18} />
          </button>
          <strong>{days.title}</strong>
          <button
            type="button"
            className="icon-button"
            aria-label="ماه بعد"
            disabled={
              !!maxDate &&
              shiftDate(days.days[days.days.length - 1], 1) > maxDate
            }
            onClick={() =>
              setMonth(shiftDate(days.days[days.days.length - 1], 1))
            }
          >
            <Icon
              name="chevron"
              size={18}
              style={{ transform: "rotate(180deg)" }}
            />
          </button>
        </div>
        {allowNoEnd && <label className="calendar-no-end"><input type="checkbox" checked={draftNoEnd} onChange={e=>setDraftNoEnd(e.target.checked)}/><span>بدون تاریخ پایان</span></label>}
        <div className="calendar-grid">
          {["ش", "ی", "د", "س", "چ", "پ", "ج"].map((day, index) => (
            <span key={index} className="weekday">
              {day}
            </span>
          ))}
          {Array.from({ length: days.offset }, (_, index) => (
            <span key={"blank-" + index} />
          ))}
          {days.days.map((key) => (
            <button
              type="button"
              key={key}
              disabled={key < today || (!!maxDate && key > maxDate)}
              className={
                key >= today && key === draft && !draftNoEnd ? "picked" : key === today ? "today" : ""
              }
              onClick={() => choose(key)}
              aria-label={dateLabel(key)}
              aria-pressed={key >= today && key === draft && !draftNoEnd}
            >
              {number(persianDate(key).day)}
            </button>
          ))}
        </div>
        {summary && (
          <div className="calendar-availability" aria-live="polite">
            {summary.ready === false ? (
              <SummarySkeleton />
            ) : summary.count > 0 ? (
              <>
                <div>
                  <span>{number(summary.count)} {slotLabel} آزاد</span>
                  <strong>{summary.minimum === null ? "قیمت در سایت سالن" : <>از {price(summary.minimum)}</>}</strong>
                </div>
                <p>
                  بازه {slotLabel} های آزاد: از ساعت {clockLabel(summary.from!)} تا{" "}
                  {clockLabel(summary.to!)}
                </p>
              </>
            ) : (
              <p>برای این روز و انتخاب های فعلی، {slotLabel} آزادی ثبت نشده است.</p>
            )}
          </div>
        )}
        <div className="calendar-footer">
          <span>{draftNoEnd ? "بدون تاریخ پایان" : dateLabel(draft)}</span>
          <button
            type="button"
            className="text-button"
            onClick={() => {
              choose(today);
              setMonth(today);
            }}
          >
            انتخاب امروز
          </button>
        </div>
        <div className="calendar-confirm">
          <button
            type="button"
            className="primary-button"
            disabled={!draftNoEnd && (draft < today || (!!maxDate && draft > maxDate))}
            onClick={() => {
              if(draftNoEnd)onNoEnd?.();else onChange(draft);
              dialog.current?.close();
            }}
          >
            {allowNoEnd ? "تایید انتخاب" : "تایید تاریخ"}
          </button>
        </div>
      </dialog>
    </>
  );
}
