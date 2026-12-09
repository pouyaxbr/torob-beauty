"use client";
import { useEffect, useState } from "react";
import type { InventoryAction } from "../../lib/booking/inventory-actions";
import { Choice } from "./controls";
import type {
  DemoInventory,
  ManagedSlot,
} from "../../lib/booking/demo-inventory";
import { dateLabel, number, price, type Venue } from "../../lib/booking/catalog";
import { todayTehran } from "../../lib/booking/calendar";
import { persianDigits } from "../../lib/shared/numbers";
import {
  orderTotal,
  paymentStatus,
  paymentLabels,
  sourceLabels,
  venueOrders,
  filterOrders,
  emptyOrderFilters,
  type OrderFilters,
} from "../../lib/booking/orders";
import Modal from "./modal";
import {bookingOrders,filterBookingOrders} from "../../lib/beauty/booking-orders";
import BookingOrderDetails from "./booking-order-details";
import Icon from "../discovery/icon";
import PriceRange from "../discovery/price-range";
import DatePicker from "../discovery/date-picker";
import ReservationEditor from "./reservation-editor";
import OrderMenu from "./order-menu";
import OrderDetails, { CancelOrder } from "./order-details";
const Left = () => (
  <Icon name="chevron" size={17} style={{ transform: "rotate(180deg)" }} />
);
function PaymentTag({ slot }: { slot: ManagedSlot }) {
  return (
    <span className={"mx-badge mx-payment-tag " + paymentStatus(slot)}>
      {paymentLabels[paymentStatus(slot)]}
    </span>
  );
}
export default function Orders({
  venue,
  data,
  onCalendar,
  compact = false,
  onViewAll,
  onSave,
  pending = false,
}: {
  venue: Venue;
  data: DemoInventory;
  onCalendar: () => void;
  compact?: boolean;
  onViewAll?: () => void;
  onSave: (action: InventoryAction, message: string) => Promise<boolean>;
  pending?: boolean;
}) {
  const [desktopRows, setDesktopRows] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(min-width:1001px)");
    const update = () => setDesktopRows(media.matches);
    update(); media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const [selectedKey, setSelectedKey] = useState("");
  const [actionMode, setActionMode] = useState("view");
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<OrderFilters>(emptyOrderFilters);
  const [draft, setDraft] = useState<OrderFilters>(emptyOrderFilters);
  const [filterOpen, setFilterOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState("created");
  const allRows = bookingOrders(venueOrders(data, venue.id));
  const firstOrderDate = allRows.reduce(
    (first, order) => (order.date < first ? order.date : first),
    todayTehran(),
  );
  const serviceNames = [
    ...new Set([
      ...(venue.services ?? []).map((service) => service.name),
      ...allRows.flatMap((order) =>
        (order.extras ?? []).map((service) => service.name),
      ),
    ]),
  ];
  const rows = filterBookingOrders(allRows, filters, query).sort((a, b) =>
    sort === "amount"
      ? orderTotal(b) - orderTotal(a)
      : sort === "date"
        ? (a.date + a.time).localeCompare(b.date + b.time)
        : a.createdAt && b.createdAt
          ? b.createdAt.localeCompare(a.createdAt)
          : a.createdAt
            ? -1
            : b.createdAt
              ? 1
              : (b.date + b.time).localeCompare(a.date + a.time),
  );
  const pages = Math.max(1, Math.ceil(rows.length / 10)),
    current = Math.min(page, pages);
  const selected = allRows.find(
    (s) =>
      (s.orderNumber || s.date + "/" + s.courtId + "/" + s.time) ===
      selectedKey,
  );
  const upcoming = allRows
    .filter((s) => s.items.some(i=>i.date>=todayTehran()&&i.orderStatus!=="cancelled"))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .slice(0, 4);
  const select = (s: (typeof allRows)[number], mode = "view") => {
    setActionMode(mode);
    setSelectedKey(s.orderNumber || s.date + "/" + s.courtId + "/" + s.time);
  };
  const chips: { key: keyof OrderFilters; label: string }[] = [];
  if (filters.courts.length)
    chips.push({
      key: "courts",
      label:
        "خدمت و متخصص: " +
        filters.courts
          .map((id) => venue.courts.find((c) => c.id === id)?.name)
          .join("، "),
    });
  if (filters.sources.length)
    chips.push({
      key: "sources",
      label:
        "روش ثبت: " + filters.sources.map((id) => sourceLabels[id]).join("، "),
    });
  if (filters.payments.length)
    chips.push({
      key: "payments",
      label:
        "پرداخت: " + filters.payments.map((id) => paymentLabels[id]).join("، "),
    });
  if (filters.from || filters.to)
    chips.push({
      key: "from",
      label:
        "روز رزرو: " + dateLabel(filters.from) + " تا " + dateLabel(filters.to),
    });
  if (filters.amount)
    chips.push({
      key: "amount",
      label:
        "مبلغ: " + price(filters.amount[0]) + " تا " + price(filters.amount[1]),
    });
  if (filters.extras.length)
    chips.push({ key: "extras", label: "خدمات: " + filters.extras.join("، ") });
  const prices = allRows.map(orderTotal),
    bounds: [number, number] = prices.length
      ? [Math.min(...prices), Math.max(...prices)]
      : [0, 0];
  function toggle(
    key: "courts" | "sources" | "payments" | "extras",
    value: string,
  ) {
    setDraft({
      ...draft,
      [key]: draft[key].includes(value)
        ? draft[key].filter((x) => x !== value)
        : [...draft[key], value],
    });
  }
  return (
    <section
      className={
        compact
          ? "mixin-panel mx-dashboard-module"
          : "mx-module mx-orders-module"
      }
    >
      {compact ? (
        <>
          <div className="mx-panel-title">
            <div>
              <h2>سفارشات</h2>
              <p>نزدیک ترین رزروها</p>
            </div>
            <Icon name="orders" size={21} />
          </div>
          {upcoming.length ? (
            <div className="mx-dashboard-rows">
              {upcoming.map((s) => (
                <button
                  type="button"
                  className="mx-dashboard-row"
                  key={s.orderNumber || s.date + "/" + s.courtId + "/" + s.time}
                  onClick={() => select(s)}
                >
                  <div>
                    <strong className="mx-order-number">
                      <bdi dir="ltr">{s.orderNumber || "ثبت نشده"}</bdi>
                    </strong>
                    <span>
                      {s.customer
                        ? [s.customer.firstName, s.customer.lastName].join(" ")
                        : "نام ثبت نشده"}
                    </span>
                  </div>
                  <div className="mx-order-row-tail">
                    <PaymentTag slot={s} />
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="mx-dashboard-empty">
              <Icon name="orders" size={28} />
              <p>رزروی برای روزهای آینده ثبت نشده.</p>
            </div>
          )}
          <div className="mx-dashboard-module-footer">
            <button className="mixin-primary" onClick={onViewAll}>
              همه سفارشات
              <Left />
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="mx-panel-title mx-module-count-title">
            <h2>سفارشات سالن</h2>
            <span className="mx-badge">{number(rows.length)} سفارش</span>
          </div>
          <div className="mx-orders-toolbar">
            <label className="mx-order-search">
              <Icon name="search" size={18} />
              <input
                aria-label="جستجو در سفارشات"
                placeholder="جستجو کنید"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
              />
            </label>
            <button
              className={"filter-button " + (chips.length ? "active" : "")}
              onClick={() => {
                setDraft({
                  ...filters,
                  from: filters.from || firstOrderDate,
                  to: filters.to || todayTehran(),
                });
                setFilterOpen(true);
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
                  className="selected-filter"
                  key={chip.key}
                  onClick={() => {
                    setFilters({
                      ...filters,
                      [chip.key]: emptyOrderFilters[chip.key],
                      ...(chip.key === "from" ? { to: "" } : {}),
                    });
                    setPage(1);
                  }}
                >
                  {chip.label}
                  <Icon name="close" size={14} />
                </button>
              ))}
              <button
                className="text-button"
                onClick={() => {
                  setFilters(emptyOrderFilters);
                  setPage(1);
                }}
              >
                پاک کردن فیلترها
              </button>
            </div>
          )}
          <div className="mx-orders-list-heading">
            <label className="sort-field">
              <Icon name="sort" size={18} />
              <span>مرتب سازی:</span>
              <select
                aria-label="مرتب سازی سفارشات"
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value);
                  setPage(1);
                }}
              >
                <option value="created">جدیدترین ثبت</option>
                <option value="date">تاریخ نوبت</option>
                <option value="amount">بیشترین مبلغ</option>
              </select>
            </label>
          </div>
          {rows.length ? (
            <div className="mx-orders-list">
              <div className="mx-orders-column-head" aria-hidden="true">
                <span>شماره سفارش</span>
                <span>رزروکننده</span>
                <span>خدمت و متخصص</span>
                <span>مبلغ کل</span>
                <span>وضعیت پرداخت</span>
                <span>عملیات</span>
              </div>
              {rows.slice((current - 1) * 10, current * 10).map((s) => (
                <div
                  role={desktopRows ? "button" : "group"}
                  tabIndex={desktopRows ? 0 : undefined}
                  onClick={desktopRows ? () => select(s) : undefined}
                  onKeyDown={desktopRows ? (event) => {
                    if (event.target !== event.currentTarget) return;
                    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); select(s); }
                  } : undefined}
                  aria-label={"سفارش " + s.orderNumber}
                  className={
                    "mx-order-list-row" +
                    (s.orderStatus === "cancelled" ? " is-cancelled" : "")
                  }
                  key={s.orderNumber || s.date + "/" + s.courtId + "/" + s.time}
                >
                  <strong className="mx-order-row-number mx-order-number">
                    <bdi dir="ltr">{s.orderNumber || "ثبت نشده"}</bdi>
                  </strong>
                  <span className="mx-order-row-customer">
                    <strong>
                      {s.customer
                        ? [s.customer.firstName, s.customer.lastName].join(" ")
                        : "نام ثبت نشده"}
                    </strong>
                    <small>
                      {sourceLabels[s.source ?? ""] ?? "ثبت در تقویم"}
                    </small>
                  </span>
                  <span className="mx-order-row-booking">
                    <strong className="mx-order-booking-desktop">
                      {s.items.length>1?s.courtName:(venue.courts.find((c) => c.id === s.courtId)?.name || s.courtName)}
                    </strong>
                    <small className="mx-order-booking-desktop">
                      {dateLabel(s.date)} - {persianDigits(s.time)}
                    </small>
                    <small className="mx-order-booking-mobile">
                      {s.items.length>1?s.courtName:(venue.courts.find((c) => c.id === s.courtId)?.name || s.courtName)}{" "}
                      - {dateLabel(s.date)} - {persianDigits(s.time)}
                    </small>
                  </span>
                  <span className="mx-order-row-bottom">
                    <small className="mx-order-row-source">
                      {sourceLabels[s.source ?? ""] ?? "ثبت در تقویم"}
                    </small>
                    <strong className="mx-order-row-amount">
                      {price(orderTotal(s))}
                    </strong>
                  </span>
                  <PaymentTag slot={s} />
                  <OrderActions
                    orderNumber={s.orderNumber ?? ""}
                    editable={!s.fixture && s.orderStatus !== "cancelled"}
                    cancelled={s.orderStatus === "cancelled"}
                    onSelect={(mode) => select(s, mode)}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="mixin-panel mx-empty">
              <Icon name="orders" size={38} />
              <h3>
                {allRows.length
                  ? "سفارشی با این مشخصات پیدا نشد"
                  : "هنوز سفارشی ثبت نشده"}
              </h3>
              {!allRows.length && <p>رزروهای اینترنتی، تلفنی و حضوری سالن اینجا نمایش داده می شوند.</p>}
              {allRows.length ? (
                <button
                  className="mx-outline"
                  onClick={() => {
                    setFilters(emptyOrderFilters);
                    setQuery("");
                    setPage(1);
                  }}
                >
                  پاک کردن جستجو و فیلترها
                </button>
              ) : (
                <button className="mixin-primary" onClick={onCalendar}>
                  ثبت رزرو دستی
                  <Left />
                </button>
              )}
            </div>
          )}
          {!!rows.length && (
            <nav className="mx-order-pagination" aria-label="صفحه بندی سفارشات">
              <button
                className="mx-outline"
                aria-label="صفحه قبل"
                disabled={current === 1}
                onClick={() => setPage(current - 1)}
              >
                <Icon name="chevron" size={16} />
                <span className="mx-pagination-word">صفحه </span>قبل
              </button>
              <span>
                صفحه {number(current)} از {number(pages)}
              </span>
              <button
                className="mx-outline"
                aria-label="صفحه بعد"
                disabled={current === pages}
                onClick={() => setPage(current + 1)}
              >
                <span className="mx-pagination-word">صفحه </span>بعد
                <Left />
              </button>
            </nav>
          )}
        </>
      )}
      <Modal
        open={filterOpen}
        title="فیلتر سفارشات"
        onClose={() => setFilterOpen(false)}
      >
        <div className="filter-content mx-order-filters-content">
          <h3>خدمت و متخصص</h3>
          <div className="filter-chip-group">
            {venue.courts.map((c) => (
              <Choice
                key={c.id}
                selected={draft.courts.includes(c.id)}
                onClick={() => toggle("courts", c.id)}
              >
                {c.name}
              </Choice>
            ))}
          </div>
          <h3>روش ثبت</h3>
          <div className="filter-chip-group">
            {Object.entries(sourceLabels).map(([id, label]) => (
              <Choice
                key={id}
                selected={draft.sources.includes(id)}
                onClick={() => toggle("sources", id)}
              >
                {label}
              </Choice>
            ))}
          </div>
          <h3>وضعیت پرداخت</h3>
          <div className="filter-chip-group">
            {Object.entries(paymentLabels).map(([id, label]) => (
              <Choice
                key={id}
                selected={draft.payments.includes(id)}
                onClick={() => toggle("payments", id)}
              >
                {label}
              </Choice>
            ))}
          </div>
          <h3>انتخاب بازه تاریخ</h3>
          <div className="mx-form-grid">
            <label>
              از روز
              <DatePicker
                value={draft.from || firstOrderDate}
                today={
                  firstOrderDate < "2020-01-01" ? firstOrderDate : "2020-01-01"
                }
                onChange={(value) => setDraft({ ...draft, from: value })}
              />
            </label>
            <label>
              تا روز
              <DatePicker
                value={draft.to || todayTehran()}
                today={
                  firstOrderDate < "2020-01-01" ? firstOrderDate : "2020-01-01"
                }
                onChange={(value) => setDraft({ ...draft, to: value })}
              />
            </label>
          </div>
          {!!draft.from && draft.to < draft.from && (
            <p role="alert" className="mx-error">
              روز پایان باید بعد از روز شروع یا همان روز باشد.
            </p>
          )}
          <h3>مبلغ کل رزرو</h3>
          {prices.length ? (
            <PriceRange
              bounds={bounds}
              value={draft.amount ?? bounds}
              step={1000}
              labels={["حداقل مبلغ رزرو", "حداکثر مبلغ رزرو"]}
              onChange={(value) =>
                setDraft({
                  ...draft,
                  amount:
                    value[0] === bounds[0] && value[1] === bounds[1]
                      ? null
                      : value,
                })
              }
            />
          ) : (
            <p className="mx-muted">پس از ثبت اولین سفارش فعال می شود.</p>
          )}
          <h3>خدمات جانبی</h3>
          <div className="filter-chip-group">
            {serviceNames.map((name) => (
              <Choice
                key={name}
                selected={draft.extras.includes(name)}
                onClick={() => toggle("extras", name)}
              >
                {name}
              </Choice>
            ))}
          </div>
          {!serviceNames.length && (
            <p className="mx-muted">هنوز خدمتی برای سالن تعریف نشده.</p>
          )}
        </div>
        <div className="mx-form-actions mx-dialog-actions">
          <button
            className="mixin-primary"
            disabled={!!draft.from && draft.to < draft.from}
            onClick={() => {
              setFilters(draft);
              setPage(1);
              setFilterOpen(false);
            }}
          >
            نمایش {number(filterBookingOrders(allRows, draft, query).length)} سفارش
            <Icon name="check" size={17} />
          </button>
          <button
            className="mx-outline"
            onClick={() =>
              setDraft({
                ...emptyOrderFilters,
                from: firstOrderDate,
                to: todayTehran(),
              })
            }
          >
            پاک کردن فیلترها
          </button>
        </div>
      </Modal>
      <Modal
        open={!!selected}
        title={
          actionMode === "edit"
            ? "ویرایش سفارش"
            : actionMode === "cancel"
              ? "لغو سفارش"
              : "جزئیات سفارش"
        }
        onClose={() => setSelectedKey("")}
        busy={pending}
      >
        {selected &&
          (selected.items.length>1?<BookingOrderDetails key={selectedKey+actionMode} order={selected} venue={venue} data={data} pending={pending} mode={actionMode} onSave={onSave} onClose={()=>setSelectedKey("")}/>:actionMode === "edit" ? (
            <ReservationEditor
              key={selectedKey}
              slot={selected.items[0]}
              data={data}
              venue={venue}
              pending={pending}
              onSave={onSave}
              onClose={() => setSelectedKey("")}
            />
          ) : actionMode === "cancel" ? (
            <CancelOrder
              slot={selected.items[0]}
              venue={venue}
              pending={pending}
              onSave={onSave}
              onClose={() => setSelectedKey("")}
            />
          ) : (
            <OrderDetails
              key={selectedKey}
              slot={selected.items[0]}
              venue={venue}
              pending={pending}
              onSave={onSave}
              onClose={() => setSelectedKey("")}
            />
          ))}
      </Modal>
    </section>
  );
}

function OrderActions({
  orderNumber,
  editable,
  cancelled,
  onSelect,
}: {
  orderNumber: string;
  editable: boolean;
  cancelled: boolean;
  onSelect: (mode: string) => void;
}) {
  return (
    <div
      className="mx-order-actions mx-order-inline-actions"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <OrderMenu
        orderNumber={orderNumber}
        editable={editable}
        onSelect={onSelect}
      />
      <button
        type="button"
        className={
          (cancelled ? "mx-outline" : "mixin-primary") + " mx-order-view-action"
        }
        aria-label={"مشاهده اطلاعات سفارش " + orderNumber}
        title="مشاهده اطلاعات"
        onClick={() => onSelect("view")}
      >
        <Icon name="orders" size={18} />
        مشاهده اطلاعات
      </button>
      {cancelled && (
        <span className="mx-cancelled-stamp" aria-label="سفارش لغو شد">
          لغو شد
        </span>
      )}
      {editable && (
        <>
          <button
            type="button"
            className="mx-outline mx-order-edit-action"
            aria-label={"ویرایش سفارش " + orderNumber}
            title="ویرایش سفارش"
            onClick={() => onSelect("edit")}
          >
            <Icon name="edit" size={18} />
          </button>
          <button
            type="button"
            className="mx-outline mx-order-cancel-action"
            aria-label={"لغو سفارش " + orderNumber}
            title="لغو سفارش"
            onClick={() => onSelect("cancel")}
          >
            <Icon name="close" size={18} />
          </button>
        </>
      )}
    </div>
  );
}
