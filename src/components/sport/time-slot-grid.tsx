"use client";
import { price } from "../../lib/sport/catalog";
export type TimeSlotView = {
  id: string;
  time: string;
  end?: string;
  price: number;
  originalPrice?: number;
  available: boolean;
  stateLabel?: string;
};
export default function TimeSlotGrid({
  slots,
  selected,
  onSelect,
  readOnly = false,
}: {
  slots: TimeSlotView[];
  selected: string | null;
  onSelect: (id: string) => void;
  readOnly?: boolean;
}) {
  const fa = (s: string) => s.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
  return (
    <div className="detail-slots">
      {slots.map((slot) => (
        <button
          type="button"
          key={slot.id}
          disabled={!slot.available || readOnly}
          className={selected === slot.id ? "selected" : ""}
          aria-pressed={selected === slot.id}
          onClick={() => onSelect(slot.id)}
        >
          <strong>{fa(slot.time)}</strong>
          {slot.originalPrice !== undefined &&
            slot.originalPrice !== slot.price && (
              <del className="sport-slot-original">
                {price(slot.originalPrice)}
              </del>
            )}
          <span>{price(slot.price)}</span>
          {!slot.available && slot.stateLabel && (
            <small>{slot.stateLabel}</small>
          )}
        </button>
      ))}
    </div>
  );
}
