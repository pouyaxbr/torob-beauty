"use client";
import { price } from "../../lib/booking/catalog";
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
  readOnly = false,grouped=false,
}: {
  slots: TimeSlotView[];
  selected: string | null;
  onSelect: (id: string) => void;
  readOnly?: boolean;grouped?:boolean;
}) {
  const fa = (s: string) => s.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
  const uniform=new Set(slots.map(s=>s.price+"/"+s.originalPrice)).size===1;
  const render=(list:TimeSlotView[])=>(<div className={"detail-slots"+(grouped&&uniform?" time-only-slots":"")}>
      {list.map((slot) => (
        <button
          type="button"
          key={slot.id}
          disabled={!slot.available || readOnly}
          className={selected === slot.id ? "selected" : ""}
          aria-pressed={selected === slot.id}
          onClick={() => onSelect(slot.id)}
        >
          <strong>{fa(slot.time)}</strong>
          {(!grouped||!uniform)&&slot.originalPrice !== undefined &&
            slot.originalPrice !== slot.price && (
              <del className="discovery-slot-original">
                {price(slot.originalPrice)}
              </del>
            )}
          {(!grouped||!uniform)&&<span>{price(slot.price)}</span>}
          {!slot.available && slot.stateLabel && (
            <small>{slot.stateLabel}</small>
          )}
        </button>
      ))}
    </div>
  );
  if(!grouped)return render(slots);
  const periods=[{label:'صبح',from:0,to:12},{label:'ظهر',from:12,to:16},{label:'عصر و شب',from:16,to:24}];
  return <div className="appointment-time-groups">{uniform&&slots[0]&&<div className="appointment-time-price"><span>مبلغ هر نوبت</span><div>{slots[0].originalPrice!==undefined&&slots[0].originalPrice!==slots[0].price&&<del>{price(slots[0].originalPrice)}</del>}<strong>{price(slots[0].price)}</strong></div></div>}{periods.map(p=>{const list=slots.filter(s=>Number(s.time.slice(0,2))>=p.from&&Number(s.time.slice(0,2))<p.to);return list.length?<section key={p.label}><h4>{p.label}</h4>{render(list)}</section>:null;})}</div>;
}
