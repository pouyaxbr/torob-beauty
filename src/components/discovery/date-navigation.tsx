"use client";
import DatePicker, { type DayAvailability } from "./date-picker";
import Icon from "./icon";
import { shiftDate } from "../../lib/booking/catalog";
export default function DateNavigation({
  value,
  today,
  onChange,
  summaryForDate,
  compact = false,
  maxDate,
  slotLabel,
}: {
  value: string;
  today: string;
  onChange: (value: string) => void;
  summaryForDate?: (date: string) => DayAvailability;
  compact?: boolean;
  maxDate?: string;
  slotLabel?: string;
}) {
  const date = value < today || (maxDate && value > maxDate) ? today : value;
  return (
    <div className={"booking-date-nav" + (compact ? " is-compact" : "")}>
      <button
        type="button"
        className="date-neighbor"
        aria-label="روز قبل"
        disabled={date <= today}
        onClick={() => onChange(shiftDate(date, -1))}
      >
        <Icon name="chevron" size={16} />
        <span className="date-neighbor-label">روز قبل</span>
      </button>
      <DatePicker
        value={date}
        today={today}
        onChange={onChange}
        summaryForDate={summaryForDate}
        compact={compact}
        maxDate={maxDate}
        slotLabel={slotLabel}
      />
      <button
        type="button"
        className="date-neighbor"
        aria-label="روز بعد"
        disabled={!!maxDate && date >= maxDate}
        onClick={() => onChange(shiftDate(date, 1))}
      >
        <span className="date-neighbor-label">روز بعد</span>
        <Icon
          name="chevron"
          size={16}
          style={{ transform: "rotate(180deg)" }}
        />
      </button>
    </div>
  );
}
