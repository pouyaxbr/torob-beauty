"use client";
import { useState } from "react";
import type { ManagedSlot } from "../../lib/sport/demo-inventory";
import type { InventoryAction } from "../../lib/sport/inventory-actions";
import { price, number, dateLabel, type Venue } from "../../lib/sport/catalog";
import { persianDigits } from "../../lib/sport/numbers";
import {
  orderTotal,
  paymentStatus,
  paymentLabels,
  sourceLabels,
} from "../../lib/sport/orders";
import { StatusSwitch, NumberInput } from "./controls";
import Modal, { FormActions } from "./modal";
import Icon from "../sport/icon";
import { useToast } from "./toasts";
type Props = {
  slot: ManagedSlot & { date: string; courtId: string };
  venue: Venue;
  pending: boolean;
  onSave: (action: InventoryAction, message: string) => Promise<boolean>;
  onClose: () => void;
};
export function CancelOrder({ slot, venue, pending, onSave, onClose }: Props) {
  const blocked = (slot.payment?.received ?? 0) > 0;
  return (
    <form
      className="mx-order-detail-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (blocked || pending) return;
        const saved = await onSave(
          {
            type: "update-order",
            venueId: venue.id,
            date: slot.date,
            courtId: slot.courtId,
            time: slot.time,
            orderNumber: slot.orderNumber!,
            orderStatus: "cancelled",
          },
          "سفارش لغو شد.",
        );
        if (saved) onClose();
      }}
    >
      <div className="mx-order-totals">
        <strong>{slot.orderNumber}</strong>
        <span>
          {slot.courtName} - {dateLabel(slot.date)} - {persianDigits(slot.time)}
        </span>
      </div>
      <p>
        {blocked
          ? "پیش از لغو، بازگشت وجه باید تعیین تکلیف شود. بازگشت خودکار وجه در این نمونه فعال نیست."
          : "این سفارش لغو و نوبت دوباره آزاد شود؟"}
      </p>
      <FormActions
        label="لغو سفارش"
        danger
        disabled={blocked}
        pending={pending}
        onCancel={onClose}
      />
    </form>
  );
}
export default function OrderDetails({
  slot,
  venue,
  pending,
  onSave,
  onClose,
}: Props) {
  const notify = useToast(),
    total = orderTotal(slot),
    cancelled = slot.orderStatus === "cancelled";
  const [tab, setTab] = useState("order"),
    [status, setStatus] = useState<"reserved" | "cancelled">(
      cancelled ? "cancelled" : "reserved",
    ),
    [note, setNote] = useState(slot.internalNote ?? "");
  const [mode, setMode] = useState(paymentStatus(slot)),
    [amount, setAmount] = useState(String(slot.payment?.received ?? "")),
    [confirmCancel, setConfirmCancel] = useState(false);
  const manual =
    !cancelled &&
    !slot.fixture &&
    ["phone", "onsite"].includes(slot.source ?? "");
  const received =
    mode === "paid" ? total : mode === "unpaid" ? 0 : Number(amount);
  const invalidPayment =
    mode === "unknown" ||
    (mode === "partial" && (!amount || received <= 0 || received >= total));
  const disabled =
    slot.fixture ||
    (tab === "order"
      ? cancelled ||
        slot.fixture ||
        status === (cancelled ? "cancelled" : "reserved")
      : tab === "payment"
        ? !manual || invalidPayment || received === slot.payment?.received
        : note === (slot.internalNote ?? ""));
  const end =
    Number(slot.time.slice(0, 2)) * 60 +
    Number(slot.time.slice(3)) +
    slot.duration;
  const endTime =
    String(Math.floor(end / 60)).padStart(2, "0") +
    ":" +
    String(end % 60).padStart(2, "0");
  const timeStamp = (value?: string) =>
    value && Number.isFinite(Date.parse(value))
      ? new Intl.DateTimeFormat("fa-IR", {
          timeZone: "Asia/Tehran",
          dateStyle: "medium",
          timeStyle: "short",
        }).format(new Date(value))
      : "ثبت نشده";
  return (
    <>
      <form
        className="mx-order-detail-form mx-tabbed-order"
        onSubmit={async (e) => {
          e.preventDefault();
          if (disabled || pending) return;
          if (tab === "order" && status === "cancelled") {
            setConfirmCancel(true);
            return;
          }
          const patch =
            tab === "notes"
              ? { internalNote: note }
              : tab === "payment"
                ? { received }
                : { orderStatus: status };
          const saved = await onSave(
            {
              type: "update-order",
              venueId: venue.id,
              date: slot.date,
              courtId: slot.courtId,
              time: slot.time,
              orderNumber: slot.orderNumber!,
              ...patch,
            },
            "اطلاعات سفارش ذخیره شد.",
          );
          if (saved) onClose();
        }}
      >
        <div
          className="mx-order-tabs"
          role="tablist"
          aria-label="بخش های سفارش"
          onKeyDown={(e) => {
            const keys = ["order", "payment", "notes"];
            if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
              e.preventDefault();
              let next =
                e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? 2
                    : (keys.indexOf(tab) + (e.key === "ArrowLeft" ? 1 : 2)) % 3;
              setTab(keys[next]);
              (
                e.currentTarget.querySelectorAll("button")[
                  next
                ] as HTMLButtonElement
              )?.focus();
            }
          }}
        >
          {[
            { id: "order", label: "اطلاعات سفارش" },
            { id: "payment", label: "پرداخت" },
            { id: "notes", label: "یادداشت‌ها" },
          ].map((t) => (
            <button
              type="button"
              key={t.id}
              role="tab"
              id={"order-tab-" + t.id}
              aria-selected={tab === t.id}
              aria-controls={"order-panel-" + t.id}
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div
          className="mx-order-tab-content"
          role="tabpanel"
          id={"order-panel-" + tab}
          aria-labelledby={"order-tab-" + tab}
        >
          {tab === "order" && (
            <>
              <div className="mx-order-reference">
                <span>شماره سفارش</span>
                <button
                  type="button"
                  className="mx-copy-order"
                  aria-label="کپی شماره سفارش"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        slot.orderNumber ?? "",
                      );
                      notify("شماره سفارش کپی شد.");
                    } catch {
                      notify("کپی خودکار در دسترس نیست.", "error");
                    }
                  }}
                >
                  <bdi dir="ltr">{slot.orderNumber ?? "ثبت نشده"}</bdi>
                  <Icon name="copy" size={17} />
                </button>
              </div>
              <section className="mx-order-identity">
                <div className="mx-order-customer">
                  <span>
                    <Icon name="user" size={19} />
                    {slot.customer
                      ? [slot.customer.firstName, slot.customer.lastName].join(
                          " ",
                        )
                      : "نام ثبت نشده"}
                  </span>
                  {slot.customer && (
                    <a href={"tel:" + slot.customer.phone}>
                      <Icon name="phone" size={18} />
                      <span dir="ltr">
                        {persianDigits(slot.customer.phone)}
                      </span>
                    </a>
                  )}
                </div>
              </section>
              <section className="mx-order-overview">
                <div className="mx-order-heading">
                  <Icon name="field" size={24} />
                  <h3>
                    {venue.courts.find((c) => c.id === slot.courtId)?.name ??
                      slot.courtName}
                  </h3>
                  <span
                    className={
                      "mx-badge mx-slot-tag " +
                      (cancelled ? "closed" : "reserved")
                    }
                  >
                    {cancelled ? "لغو شده" : "رزرو شده"}
                  </span>
                </div>
                <div className="mx-order-when">
                  <span>
                    <Icon name="calendar" size={18} />
                    {dateLabel(slot.date)}
                  </span>
                  <span>
                    <Icon name="clock" size={18} />
                    <b dir="ltr">
                      {persianDigits(venue.beauty ? slot.time : slot.time + " - " + endTime)}
                    </b>
                    {!venue.beauty && <small>({number(slot.duration)} دقیقه)</small>}
                  </span>
                </div>
                <span className="mx-badge">
                  {sourceLabels[slot.source ?? ""] ?? "ثبت در تقویم"}
                </span>
                <p className="mx-order-created">
                  زمان ثبت سفارش: {timeStamp(slot.createdAt)}
                </p>
              </section>
              {!!slot.extras?.length && (
                <section className="mx-order-section">
                  <h3>تجهیزات و خدمات</h3>
                  <dl className="mx-order-totals mx-order-extras-list">
                    {slot.extras.map((s) => (
                      <div key={s.id}>
                        <dt>
                          {s.name}
                          {s.unit === "each"
                            ? ` (${number(s.quantity)} عدد)`
                            : ""}
                        </dt>
                        <dd>{price(s.price * s.quantity)}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}
              <section className="mx-order-section">
                <h3>وضعیت سفارش</h3>
                <StatusSwitch
                  label="وضعیت سفارش"
                  value={status}
                  disabled={cancelled || slot.fixture}
                  onChange={(value) =>
                    setStatus(value as "reserved" | "cancelled")
                  }
                  options={[
                    { id: "reserved", label: "رزرو شده", tone: "info" },
                    { id: "cancelled", label: "لغو شده", tone: "danger" },
                  ]}
                />
              </section>
            </>
          )}
          {tab === "payment" && (
            <section className="mx-order-section">
              <div className="mx-order-payment-heading">
                <h3>وضعیت پرداخت</h3>
                <span
                  className={"mx-badge mx-payment-tag " + paymentStatus(slot)}
                >
                  {paymentLabels[paymentStatus(slot)]}
                </span>
              </div>
              <dl className="mx-order-totals">
                {slot.discount && <div><dt>تخفیف ({slot.discount.code})</dt><dd>{price(slot.discount.amount)}</dd></div>}
                <div>
                  <dt>مبلغ کل سفارش</dt>
                  <dd>{price(total)}</dd>
                </div>
                <div>
                  <dt>دریافتی ثبت شده</dt>
                  <dd>
                    {slot.payment ? price(slot.payment.received) : "ثبت نشده"}
                  </dd>
                </div>
                <div>
                  <dt>مانده</dt>
                  <dd>
                    {slot.payment
                      ? price(total - slot.payment.received)
                      : "ثبت نشده"}
                  </dd>
                </div>
              </dl>
              {manual && (
                <fieldset
                  className="mx-order-payment-editor"
                  disabled={pending}
                >
                  <legend className="mx-sr-only">وضعیت پرداخت</legend>
                  <StatusSwitch
                    label="وضعیت پرداخت"
                    value={mode}
                    onChange={setMode}
                    disabled={pending}
                    options={[
                      { id: "unknown", label: "نامشخص", tone: "neutral" },
                      { id: "unpaid", label: "پرداخت نشده", tone: "danger" },
                      {
                        id: "partial",
                        label: "ناقص",
                        tone: "warning",
                      },
                      { id: "paid", label: "تسویه شده", tone: "success" },
                    ]}
                  />
                  {mode === "partial" && (
                    <label>
                      مبلغ کل دریافت شده (تومان)
                      <NumberInput
                        required
                        value={amount}
                        onValue={setAmount}
                      />
                      <small>بیشتر از صفر و کمتر از {price(total)}</small>
                    </label>
                  )}
                </fieldset>
              )}
              {slot.source === "online" && (
                <>
                  <h3>اطلاعات درگاه</h3>
                  <dl className="mx-order-totals mx-order-extras-list">
                    <div>
                      <dt>درگاه پرداخت</dt>
                      <dd>{slot.payment?.gateway?.provider ?? "متصل نشده"}</dd>
                    </div>
                    <div>
                      <dt>شناسه تراکنش</dt>
                      <dd>
                        {slot.payment?.gateway?.transactionId ?? "ثبت نشده"}
                      </dd>
                    </div>
                    <div>
                      <dt>شماره پیگیری</dt>
                      <dd>{slot.payment?.gateway?.reference ?? "ثبت نشده"}</dd>
                    </div>
                    <div>
                      <dt>زمان پرداخت</dt>
                      <dd>{timeStamp(slot.payment?.gateway?.paidAt)}</dd>
                    </div>
                  </dl>
                </>
              )}
            </section>
          )}
          {tab === "notes" && (
            <section className="mx-order-section">
              <label className="mx-order-note-label">
                یادداشت داخلی
                <textarea
                  aria-label="یادداشت داخلی"
                  rows={6}
                  maxLength={3000}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="یادداشت مربوط به این سفارش را بنویسید"
                />
              </label>
              <small className="mx-muted">
                فقط در پنل سالن نمایش داده می شود.
              </small>
            </section>
          )}
        </div>
        <FormActions
          label="ذخیره اطلاعات"
          pending={pending}
          disabled={disabled}
          onCancel={onClose}
        />
      </form>
      <Modal
        open={confirmCancel}
        title="لغو سفارش"
        busy={pending}
        onClose={() => setConfirmCancel(false)}
      >
        {confirmCancel && (
          <CancelOrder
            slot={slot}
            venue={venue}
            pending={pending}
            onSave={async (action, message) => {
              const saved = await onSave(action, message);
              if (saved) onClose();
              return saved;
            }}
            onClose={() => setConfirmCancel(false)}
          />
        )}
      </Modal>
    </>
  );
}
