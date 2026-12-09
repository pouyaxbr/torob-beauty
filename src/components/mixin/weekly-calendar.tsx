"use client";
import { useState } from "react";
import {
  weekdays,
  rollingCalendarDates,
  validateWeeklyProgram,
  nextWeeklySlot,
  todayTehran,
  type WeeklySlot,
  type WeeklyCalendar,
} from "../../lib/booking/calendar";
import { number, price, type Venue } from "../../lib/booking/catalog";
import type { InventoryAction } from "../../lib/booking/inventory-actions";
import { Choice, NumberInput, TimeInput } from "./controls";
import Modal, { ConfirmDialog, FormActions } from "./modal";
import Icon from "../discovery/icon";
import { persianDigits } from "../../lib/shared/numbers";
import { requestId } from "../../lib/shared/request-id";
const minutes = (s: string) =>
  s === "24:00"
    ? 1440
    : /^([01]\d|2[0-3]):[0-5]\d$/.test(s)
      ? Number(s.slice(0, 2)) * 60 + Number(s.slice(3))
      : NaN;
const clock = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
const blank = (): WeeklySlot => ({
  start: "08:00",
  end: "09:00",
  price: 0,
  days: [],
  dayPrices: {},
});
const pricesOf = (r: WeeklySlot) =>
  r.days.map((d) => r.dayPrices?.[String(d)] ?? r.price);
const rangePrice = (values: number[]) => {
  if (!values.length) return "قیمت ثبت نشده";
  const min = Math.min(...values),
    max = Math.max(...values);
  return min === max ? price(min) : `${number(min)} تا ${price(max)}`;
};
export default function WeeklyCalendar({
  venue,
  pending,
  onSave,
  onSettings,
  resources = venue.courts,
  calendars: suppliedCalendars,
  serviceOptions,
}: {
  resources?: { id: string; name: string }[];
  calendars?: WeeklyCalendar[];
  serviceOptions?: { id: string; label: string }[];
  onSettings: () => void;
  venue: Venue;
  pending: boolean;
  onSave: (a: InventoryAction, m: string) => Promise<boolean>;
}) {
  const beauty = !!serviceOptions;
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [deletingRow, setDeletingRow] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<WeeklyCalendar | null>(null);
  const [expanded, setExpanded] = useState<number | null>(0);
  const [editingId, setEditingId] = useState<string | null>(null),
    [open, setOpen] = useState(false),
    [name, setName] = useState("برنامه هفتگی"),
    [ids, setIds] = useState<string[]>([]),
    [rows, setRows] = useState<WeeklySlot[]>([blank()]),
    [error, setError] = useState("");
  const days = venue.bookingWindowDays || 14,
    dates = rollingCalendarDates(days),
    calendars = suppliedCalendars ?? venue.calendars ?? [];
  function begin(c?: WeeklyCalendar) {
    setExpanded(0);
    setEditingId(c?.id ?? null);
    setName(c?.name ?? "برنامه هفتگی");
    setIds(c?.courtIds ?? resources.map((c) => c.id));
    setSelectedServices(c?.serviceIds ?? []);
    setRows(
      c
        ? c.rows.map((r) => ({
            ...r,
            days: [...r.days],
            dayPrices: r.dayPrices
              ? { ...r.dayPrices }
              : Object.fromEntries(r.days.map((d) => [String(d), r.price])),
          }))
        : [blank()],
    );
    setError("");
    setOpen(true);
  }
  function change(i: number, patch: Partial<WeeklySlot>) {
    setRows((previous) =>
      previous.map((r, j) => (j === i ? { ...r, ...patch } : r)),
    );
    setError("");
  }
  let programError = "";
  let valid = true;
  try {
    validateWeeklyProgram(rows);
  } catch (validation) {
    valid = false;
    if (rows.every((row) => row.days.length))
      programError = (validation as Error).message;
  }
  const count = valid
    ? dates.reduce(
        (sum, date) =>
          sum +
          rows.filter((r) =>
            r.days.includes(new Date(date + "T12:00:00Z").getUTCDay()),
          ).length,
        0,
      ) * ids.length
    : 0;
  const addRow = () => {
    try {
      const next = nextWeeklySlot(rows[rows.length - 1]);
      setExpanded(rows.length);
      setRows([...rows, next]);
      setError("");
    } catch (error) {
      setError((error as Error).message);
    }
  };
  return (
    <>
      <ConfirmDialog
        open={deletingRow !== null}
        title="حذف بازه"
        message={`بازه ${number((deletingRow ?? 0) + 1)} از برنامه هفتگی حذف شود؟ تغییرات بعد از ذخیره تقویم اعمال می شوند.`}
        label="حذف بازه"
        onClose={() => setDeletingRow(null)}
        onConfirm={() => {
          if (deletingRow === null) return;
          setRows(rows.filter((_, i) => i !== deletingRow));
          setExpanded(Math.max(0, deletingRow - 1));
          setDeletingRow(null);
          setError("");
        }}
      />
      <div className="mx-calendar-window">
        <Icon name="calendar" size={20} />
        <div>
          <strong>رزرو تا {number(days)} روز آینده</strong>
          <p>طبق تنظیمات سالن، این بازه هر روز جلو می رود.</p>
        </div>
        <button type="button" className="mx-outline" onClick={onSettings}>
          <Icon name="settings" size={18} />
          تغییر تنظیمات
        </button>
      </div>
      <section className="mx-module mx-weekly-calendar">
        <div className="mx-panel-title mx-calendar-title">
          <h2>تقویم‌ها</h2>
          <button className="mixin-primary" onClick={() => begin()}>
            <Icon name="plus" size={18} />
            افزودن تقویم
          </button>
          <span className="mx-badge mx-calendar-count">
            {number(calendars.length)} تقویم
          </span>
        </div>
        {!calendars.length && (
          <div className="mx-calendar-empty">
            <Icon name="calendar" size={36} />
            <h3>اولین برنامه هفتگی را بساز</h3>
            <p>
              {beauty
                ? "متخصص، نوع خدمت، ساعت ها و قیمت هر روز را مشخص کن."
                : "ساعت ها و قیمت هر روز را مشخص کن تا سانس های زمین ساخته شوند."}
            </p>
          </div>
        )}
        <div className="mx-calendar-list">
          {calendars.map((c) => (
            <article className="mx-calendar-card" key={c.id}>
              <header>
                <div>
                  <h3>{c.name}</h3>
                  <div className="mx-calendar-grounds">
                    {c.courtIds.map((id) => (
                      <span className="mx-badge" key={id}>
                        {resources.find((court) => court.id === id)?.name ??
                          (beauty ? "متخصص" : "زمین")}
                      </span>
                    ))}
                    {c.serviceIds?.map((id) => (
                      <span className="mx-badge" key={id}>
                        {serviceOptions?.find((s) => s.id === id)?.label}
                      </span>
                    ))}
                  </div>
                </div>
                {c.rows.length > 3 && (
                  <span className="mx-calendar-more-mobile mx-muted">
                    <bdi dir="ltr">+{number(c.rows.length - 3)}</bdi> بازه دیگر
                  </span>
                )}
              </header>
              <div className="mx-calendar-preview">
                {c.rows.slice(0, 3).map((r, i) => (
                  <div key={i}>
                    <div>
                      <strong className="mx-calendar-time-range" dir="rtl">
                        <bdi dir="ltr">
                          {persianDigits(clock(minutes(r.start)))}
                        </bdi>
                        <span aria-hidden="true">-</span>
                        <bdi dir="ltr">
                          {persianDigits(clock(minutes(r.end)))}
                        </bdi>
                      </strong>
                      <span>
                        {r.days.length === 7
                          ? "همه روزها"
                          : weekdays
                              .filter((d) => r.days.includes(d.id))
                              .map((d) => d.label)
                              .join("، ")}
                      </span>
                    </div>
                    <span>{rangePrice(pricesOf(r))}</span>
                  </div>
                ))}
              </div>
              <footer>
                <span className="mx-muted mx-calendar-more-desktop">
                  {c.rows.length > 3 && (
                    <>
                      <bdi dir="ltr">+{number(c.rows.length - 3)}</bdi> بازه
                      دیگر
                    </>
                  )}
                </span>
                <button
                  className="mx-outline"
                  onClick={() => begin(c)}
                  aria-label={"ویرایش تقویم " + c.name}
                >
                  <Icon name="edit" size={17} />
                  ویرایش تقویم
                </button>
                <button
                  type="button"
                  className="mx-outline mx-calendar-delete-action"
                  aria-label={"حذف تقویم " + c.name}
                  title="حذف تقویم"
                  onClick={() => setDeleting(c)}
                >
                  <Icon name="trash" size={18} />
                </button>
              </footer>
            </article>
          ))}
        </div>
        <Modal
          open={open}
          title={editingId ? "ویرایش تقویم" : "افزودن تقویم"}
          busy={pending}
          wide
          onClose={() => setOpen(false)}
        >
          {open && (
            <form
              className="mx-editor-form mx-weekly-form mx-weekly-editor"
              onSubmit={async (e) => {
                e.preventDefault();
                setError("");
                try {
                  validateWeeklyProgram(rows);
                } catch (e) {
                  setError((e as Error).message);
                  return;
                }
                const currentDates = rollingCalendarDates(
                  venue.bookingWindowDays || 14,
                );
                if (
                  await onSave(
                    {
                      type: editingId ? "update-calendar" : "create-calendar",
                      venueId: venue.id,
                      calendar: {
                        id: editingId ?? "calendar-" + requestId(),
                        name,
                        courtIds: ids,
                        ...(beauty ? { serviceIds: selectedServices } : {}),
                        rolling: true,
                        from: currentDates[0],
                        to: currentDates[currentDates.length - 1],
                        rows,
                      },
                    },
                    editingId
                      ? "تقویم ویرایش شد؛ رزروها حفظ شدند."
                      : "تقویم ساخته شد.",
                  )
                )
                  setOpen(false);
              }}
            >
              <section className="mx-weekly-basics">
                <label>
                  نام تقویم
                  <input
                    required
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                <fieldset>
                  <legend>{beauty ? "متخصصان" : "زمین ها"}</legend>
                  <div className="mx-choice-row">
                    {resources.map((c) => (
                      <Choice
                        key={c.id}
                        selected={ids.includes(c.id)}
                        onClick={() =>
                          setIds(
                            ids.includes(c.id)
                              ? ids.filter((id) => id !== c.id)
                              : [...ids, c.id],
                          )
                        }
                      >
                        {c.name}
                      </Choice>
                    ))}
                  </div>
                </fieldset>
              </section>
              {beauty && (
                <fieldset className="mx-service-form-section">
                  <legend>نوع خدمات</legend>
                  <div className="mx-choice-row">
                    {serviceOptions.map((s) => (
                      <Choice
                        key={s.id}
                        selected={selectedServices.includes(s.id)}
                        onClick={() =>
                          setSelectedServices(
                            selectedServices.includes(s.id)
                              ? selectedServices.filter((id) => id !== s.id)
                              : [...selectedServices, s.id],
                          )
                        }
                      >
                        {s.label}
                      </Choice>
                    ))}
                  </div>
                </fieldset>
              )}
              <section className="mx-weekly-program">
                <div className="mx-week-program-title">
                  <h3>برنامه هفتگی</h3>
                  <span className="mx-badge mx-calendar-currency">
                    قیمت ها به تومان
                  </span>
                </div>
                <p className="mx-muted">
                  {beauty
                    ? "برای روزهای فعال قیمت وارد کن؛ خانه خالی یعنی نوبتی برای آن روز نداریم."
                    : "برای روزهای فعال قیمت وارد کن؛ خانه خالی یعنی سانسی برای آن روز نداریم."}
                </p>
                <div className="mx-week-editor-grid">
                  <div className="mx-week-editor-head" aria-hidden="true">
                    <span>از ساعت</span>
                    <span>تا ساعت</span>
                    {weekdays.map((d) => (
                      <span key={d.id}>{d.label}</span>
                    ))}
                    <span />
                  </div>
                  {rows.map((r, i) => (
                    <section
                      className={
                        "mx-week-editor-row" +
                        (expanded === i ? " is-expanded" : "")
                      }
                      key={i}
                      aria-label={"بازه " + number(i + 1)}
                    >
                      <div className="mx-week-row-label">
                        <strong>بازه {number(i + 1)}</strong>
                        <button
                          className="mx-outline mx-week-row-toggle"
                          type="button"
                          aria-label={"باز و بسته کردن بازه " + number(i + 1)}
                          aria-expanded={expanded === i}
                          onClick={() => setExpanded(expanded === i ? null : i)}
                        >
                          <Icon
                            name="chevron"
                            size={16}
                            style={{
                              transform:
                                expanded === i
                                  ? "rotate(-90deg)"
                                  : "rotate(90deg)",
                            }}
                          />
                        </button>
                      </div>
                      <div className="mx-week-collapsed-summary">
                        <strong dir="rtl">
                          <bdi dir="ltr">{persianDigits(r.start)}</bdi> تا{" "}
                          <bdi dir="ltr">{persianDigits(r.end)}</bdi>
                        </strong>
                        <span>{rangePrice(pricesOf(r))}</span>
                      </div>
                      <div className="mx-week-hours">
                        <label>
                          <span>از ساعت</span>
                          <TimeInput
                            aria-label={"شروع بازه " + number(i + 1)}
                            required
                            value={r.start}
                            onValue={(start) => change(i, { start })}
                          />
                        </label>
                        <label>
                          <span>تا ساعت</span>
                          <TimeInput
                            aria-label={"پایان بازه " + number(i + 1)}
                            endOfDay
                            required
                            value={r.end}
                            onValue={(end) => change(i, { end })}
                          />
                        </label>
                      </div>
                      <div className="mx-week-day-prices">
                        {weekdays.map((d) => (
                          <label key={d.id}>
                            <span>{d.label}</span>
                            <NumberInput
                              aria-label={
                                "قیمت " + d.label + "، بازه " + number(i + 1)
                              }
                              value={r.dayPrices?.[String(d.id)] ?? ""}
                              onValue={(value) => {
                                const dayPrices = { ...r.dayPrices };
                                if (value)
                                  dayPrices[String(d.id)] = Number(value);
                                else delete dayPrices[String(d.id)];
                                change(i, {
                                  dayPrices,
                                  days: weekdays
                                    .filter(
                                      (d) =>
                                        dayPrices[String(d.id)] !== undefined,
                                    )
                                    .map((d) => d.id),
                                });
                              }}
                            />
                          </label>
                        ))}
                      </div>
                      <div className="mx-week-row-actions">
                        <button
                          className="mx-outline"
                          type="button"
                          title="کپی اولین قیمت برای همه روزها"
                          aria-label={
                            "قیمت یکسان برای روزهای بازه " + number(i + 1)
                          }
                          disabled={!r.days.length || pending}
                          onClick={() => {
                            const first = weekdays.find((d) =>
                              r.days.includes(d.id),
                            );
                            if (!first) return;
                            const value =
                              r.dayPrices?.[String(first.id)] ?? r.price;
                            change(i, {
                              days: weekdays.map((d) => d.id),
                              dayPrices: Object.fromEntries(
                                weekdays.map((d) => [String(d.id), value]),
                              ),
                            });
                          }}
                        >
                          <Icon name="copy" size={17} />
                          <span>قیمت یکسان</span>
                        </button>
                        <button
                          className="mx-outline mx-week-delete"
                          type="button"
                          aria-label={"حذف بازه " + number(i + 1)}
                          title="حذف بازه"
                          disabled={rows.length === 1 || pending}
                          onClick={() => setDeletingRow(i)}
                        >
                          <Icon name="trash" size={17} />
                        </button>
                      </div>
                    </section>
                  ))}
                </div>
                <button
                  className="mx-outline mx-week-add-row"
                  type="button"
                  disabled={rows.length >= 40 || pending}
                  onClick={addRow}
                >
                  <Icon name="plus" size={18} />
                  افزودن بازه
                </button>
              </section>
              <div className="mx-calendar-editor-summary">
                <span>
                  <Icon name="calendar" size={18} />
                  تا {number(days)} روز آینده
                </span>
                {count > 0 && (
                  <span>
                    {number(count)} {beauty ? "نوبت" : "سانس"} برای{" "}
                    {number(ids.length)} {beauty ? "متخصص" : "زمین"}
                  </span>
                )}
              </div>
              <p className="mx-muted mx-calendar-preservation">
                {beauty
                  ? "این برنامه به متخصصان و خدمات انتخاب شده اختصاص دارد."
                  : "ویرایش برنامه روی سانس های آزاد اعمال می شود؛ رزروها و سانس های بسته حفظ می شوند."}
              </p>
              {(error || programError) && (
                <p className="mx-error" role="alert">
                  {persianDigits(error || programError)}
                </p>
              )}
              <FormActions
                label={editingId ? "ذخیره تقویم" : "ساخت تقویم"}
                pending={pending}
                disabled={
                  !ids.length ||
                  !count ||
                  !valid ||
                  (beauty && !selectedServices.length)
                }
                onCancel={() => setOpen(false)}
              />
            </form>
          )}
        </Modal>
      </section>
      <Modal
        open={!!deleting}
        title="حذف تقویم"
        busy={pending}
        onClose={() => setDeleting(null)}
      >
        {deleting && (
          <form
            className="mx-order-detail-form"
            onSubmit={async (event) => {
              event.preventDefault();
              if (
                await onSave(
                  {
                    type: "delete-calendar",
                    venueId: venue.id,
                    calendarId: deleting.id,
                  },
                  "تقویم حذف شد؛ رزروها حفظ شدند.",
                )
              )
                setDeleting(null);
            }}
          >
            <strong>{deleting.name}</strong>
            <p>
              {beauty ? "نوبت های آزاد این برنامه حذف می شوند. رزروها و نوبت های بسته باقی می مانند." : "سانس های آزاد این برنامه حذف می شوند. رزروها، سانس های بسته و تغییرات موردی باقی می مانند."}
            </p>
            <FormActions
              label="حذف تقویم"
              danger
              pending={pending}
              onCancel={() => setDeleting(null)}
            />
          </form>
        )}
      </Modal>
    </>
  );
}
