"use client";

import { number } from "../../lib/booking/catalog";
import { categories, type BeautyCategory } from "../../lib/beauty/catalog";
import { Choice } from "../mixin/controls";
import CategoryIcon from "./category-icon";
import Icon from "../discovery/icon";
import TimeSlotGrid, { type TimeSlotView } from "../discovery/time-slot-grid";

type ServiceOption = { id: string; label: string; duration?: number; maxDuration?: number };

export function BeautyCategoryPicker({ available, selected, onSelect }: {
  available: BeautyCategory[];
  selected?: string | null;
  onSelect: (id: BeautyCategory) => void;
}) {
  return (
    <fieldset className="mx-client-court-choice">
      <legend>دسته خدمت</legend>
      <div className="mx-choice-row">
        {categories.filter(category=>available.includes(category.id)).map(category=>(
          <Choice key={category.id} selected={selected===category.id} onClick={()=>onSelect(category.id)}>
            <CategoryIcon category={category.id} size={22}/>{category.label}
          </Choice>
        ))}
      </div>
    </fieldset>
  );
}

export function BeautyServicePicker({
  services, selected, onSelect,
}: {
  services: ServiceOption[];
  selected?: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <section className="beauty-service-selection">
      <h3>انتخاب خدمت</h3>
      <div className="service-options">
        {services.map(service => (
          <button
            key={service.id}
            type="button"
            className={"service-option" + (selected === service.id ? " selected" : "")}
            aria-pressed={selected === service.id}
            onClick={() => onSelect(service.id)}
          >
            <span className="service-radio" aria-hidden="true" />
            <span>
              <strong>{service.label}</strong>
              {!!service.duration && <small>{service.maxDuration ? `${number(service.duration)} تا ${number(service.maxDuration)}` : number(service.duration)} دقیقه</small>}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function BeautyAppointmentGrid({
  slots, selected, onSelect,
}: {
  slots: TimeSlotView[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <section className="beauty-appointment-grid">
      <div className="mx-client-times-heading">
        <h3>انتخاب نوبت</h3>
        <span>{number(slots.length)} زمان قابل انتخاب</span>
      </div>
      {slots.length ? <TimeSlotGrid slots={slots} selected={selected} onSelect={onSelect} /> :
        <div className="mx-client-empty mx-empty">
          <Icon name="calendar" size={32} />
          <h3>برای این روز نوبت آزادی نداریم</h3>
          <p>روز دیگری را از تقویم انتخاب کن.</p>
        </div>}
    </section>
  );
}
