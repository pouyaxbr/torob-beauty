"use client";
import Icon from "../discovery/icon";
import {hasTorobOffer,offerPrice,type OfferVenue} from "../../lib/booking/discounts";
import { number, price } from "../../lib/booking/catalog";
import type { BookingService } from "../../lib/booking/mixin-model";
export default function BookingExtras({
  services,
  value,
  onChange,
  disabled = false,
  offer,
  kind = "sport",
}: {
  services: Pick<BookingService, "id" | "name" | "price" | "unit" | "capacity">[];
  value: Record<string, number>;
  onChange: (value: Record<string, number>) => void;
  disabled?: boolean;
  offer?: OfferVenue;
  kind?: "sport" | "beauty";
}) {
  if (!services.length) return null;
  return (
    <section className={"mx-booking-extras" + (kind === "beauty" ? " mx-booking-extras-beauty" : "")}>
      <div className="mx-order-payment-heading">
        <h3>{kind === "beauty" ? "افزودنی‌های نوبت" : "تجهیزات و خدمات"}</h3>
        <span className="mx-badge">اختیاری</span>
      </div>
      {services.map((service) => {
        const count = value[service.id] || 0;
        const copy = <span className="mx-booking-extra-copy">
          <strong>{service.name}</strong>
          <span>
            {hasTorobOffer(offer || {}) && <del>{price(service.price)}</del>}{price(offerPrice(offer || {},service.price))}
            {kind === "beauty"
              ? service.unit === "each" ? " برای هر ناخن" : " برای هر نوبت"
              : service.unit === "each" ? " برای هر عدد" : " برای هر سانس"}
          </span>
        </span>;
        if (service.unit !== "each") return (
          <label className="mx-booking-extra mx-booking-extra-toggle" key={service.id}>
            {copy}
            <span className="mx-booking-extra-control">
              <input
                type="checkbox"
                aria-label={"افزودن " + service.name}
                checked={!!count}
                disabled={disabled}
                onChange={event=>onChange({...value,[service.id]:event.target.checked ? 1 : 0})}
              />
            </span>
          </label>
        );
        return (
          <div className="mx-booking-extra" key={service.id}>
            {copy}
            <div className="mx-booking-extra-control">
              <div className="mx-extra-counter">
                <button
                  type="button"
                  className="mx-outline"
                  disabled={disabled || count >= Math.min(10,service.capacity ?? 10)}
                  aria-label={"افزودن " + service.name}
                  onClick={() =>
                    onChange({ ...value, [service.id]: count + 1 })
                  }
                >
                  <Icon name="plus" size={17} />
                  {!count && "افزودن"}
                </button>
                {count > 0 && (
                  <>
                    <b>{number(count)}</b>
                    <button
                      type="button"
                      className="mx-outline"
                      disabled={disabled}
                      aria-label={"کم کردن " + service.name}
                      onClick={() =>
                        onChange({ ...value, [service.id]: count - 1 })
                      }
                    >
                      <Icon name={count === 1 ? "trash" : "minus"} size={17} />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
