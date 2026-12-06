"use client";
import type { Venue } from "../../lib/sport/catalog";
import type { InventoryAction } from "../../lib/sport/inventory-actions";
import { beautySetup, beautyServiceOptions } from "../../lib/beauty/mixin";
import WeeklyCalendar from "./weekly-calendar";
import Icon from "../sport/icon";
export default function BeautyCalendar({
  venue,
  pending,
  onSave,
  onSettings,
  onStaff,
  onServices,
}: {
  venue: Venue;
  pending: boolean;
  onSave: (a: InventoryAction, m: string) => Promise<boolean>;
  onSettings: () => void;
  onStaff: () => void;
  onServices: () => void;
}) {
  const setup = beautySetup(venue.beauty),
    options = beautyServiceOptions(setup.audiences || setup.audience).filter((s) =>
      setup.serviceIds.includes(s.id),
    );
  if (!setup.staff.length || !options.length)
    return (
      <section className="mixin-panel mx-empty">
        <Icon name="calendar" size={40} />
        <h2>
          {!setup.staff.length
            ? "اول متخصصان سالن را اضافه کن"
            : "اول خدمات سالن را انتخاب کن"}
        </h2>
        <p>هر تقویم به متخصص، نوع خدمت و قیمت بازه های زمانی وصل می شود.</p>
        <button
          className="mixin-primary"
          onClick={!setup.staff.length ? onStaff : onServices}
        >
          {!setup.staff.length ? "افزودن متخصص" : "افزودن خدمات"}
        </button>
      </section>
    );
  return (
    <WeeklyCalendar
      key={venue.id}
      venue={venue}
      pending={pending}
      onSettings={onSettings}
      resources={setup.staff}
      serviceOptions={options}
      calendars={setup.calendars.map((c) => ({ ...c, courtIds: c.staffIds }))}
      onSave={async (action, message) => {
        let calendars = setup.calendars;
        if (
          action.type === "create-calendar" ||
          action.type === "update-calendar"
        ) {
          const { courtIds, serviceIds, ...rest } = action.calendar;
          const calendar = {
            ...rest,
            staffIds: courtIds,
            serviceIds: serviceIds || [],
          };
          calendars = [
            ...calendars.filter((c) => c.id !== calendar.id),
            calendar,
          ];
        } else if (action.type === "delete-calendar")
          calendars = calendars.filter((c) => c.id !== action.calendarId);
        else return false;
        return onSave(
          {
            type: "beauty-setup",
            venueId: venue.id,
            setup: { ...setup, calendars },
          },
          message,
        );
      }}
    />
  );
}
