"use client";
import { serviceAvailable } from "../../lib/sport/mixin-model";
import { useState, useRef, type FormEvent } from "react";
import Modal, { ConfirmDialog, FormActions } from "./modal";
import { ToastProvider, useToast } from "./toasts";
import { useDemoInventory } from "../sport/use-demo-inventory";
import {
  managedSlots,
  putSlot,
  type ManagedSlot,
} from "../../lib/sport/demo-inventory";
import {
  dateLabel,
  number,
  price,
  sportLabel,
  type Venue,
} from "../../lib/sport/catalog";
import { Choice, NumberInput, TimeInput } from "./controls";
import { persianDigits } from "../../lib/shared/numbers";
import Icon from "../sport/icon";
import BookingExtras from "./booking-extras";
import ReservationEditor from "./reservation-editor";
import SessionList from "./session-list";
import {beautyResource} from '../../lib/beauty/appointments';
import {venueOrders,type Order} from '../../lib/sport/orders';
import OrderDetails from './order-details';
import { sessionSummary, sessionEnd } from "../../lib/sport/session-view";
import { clockLabel, minutesOf } from "../../lib/sport/filters";
function todayInTehran() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
const parseTime=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3));
export default function MixinAdmin() {
  const client = useDemoInventory();
  return (
    <ToastProvider>
      <CalendarEditor client={client} />
    </ToastProvider>
  );
}
export function CalendarEditor({
  client,
  embedded = false,
  tab = "calendar",
}: {
  client: ReturnType<typeof useDemoInventory>;
  embedded?: boolean;
  tab?: string;
}) {
  const notify = useToast();
  const {
    data,
    save,
    ready,
    error,
    canEdit,
    pending,
    revision,
    refresh,
    unlock,
  } = client;
  const supply = data.venues.filter((v) => v.connection === "mixin");
  const [venueId, setVenueId] = useState("sarv");
  const venue = supply.find((v) => v.id === venueId) || supply[0];
  const [sectionState, setSection] = useState("calendar");
  const section = embedded ? tab : sectionState;
  const [beautyServiceId,setBeautyServiceId]=useState(''),[beautyStaffIds,setBeautyStaffIds]=useState<string[]>([]);
  const [viewingBooking,setViewingBooking]=useState<Order|null>(null);
  const [courtId, setCourtId] = useState(venue.courts[0].id);
  const court = venue.courts.find((c) => c.id === courtId) || venue.courts[0];
  const [date, setDate] = useState(todayInTehran);
  const [editingOrder, setEditingOrder] = useState<ManagedSlot | null>(null);
  const [blocking, setBlocking] = useState<ManagedSlot | null>(null);
  const [cancelling, setCancelling] = useState<ManagedSlot | null>(null);
  const [booking, setBooking] = useState<{
    slot: ManagedSlot;
    source: "phone" | "onsite";
  } | null>(null);
  const [extras, setExtras] = useState<Record<string, number>>({});
  const availableServices = (venue.services ?? []).filter(
    (service) =>
      serviceAvailable(service) &&
      (!service.courtIds?.length || service.courtIds.includes(court.id)),
  );
  const [customer, setCustomer] = useState({
    firstName: "",
    lastName: "",
    phone: "",
  });
  const setMessage = (text: string) => {
    if (text) notify(text);
  };
  const [adminPassword, setAdminPassword] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingRevision, setEditingRevision] = useState(-1);
  const formRevisions = useRef(new WeakMap<HTMLFormElement, number>());
  const [start, setStart] = useState("13:00"),
    [end, setEnd] = useState("14:00"),
    [amount, setAmount] = useState("850000");
  const selectedResources=venue.beauty?venue.courts.filter(c=>beautyResource(c.id)?.serviceId===beautyServiceId&&(!beautyStaffIds.length||beautyStaffIds.includes(beautyResource(c.id)!.staffId))):[court];
  const slotsForDay=(day:string)=>selectedResources.flatMap(c=>{
    const used=new Set<string>();
    return managedSlots(data,venue,day,c.sport,c.id).flatMap(s=>{
      if(s.busy){const target=venueOrders(data,venue.id).find(o=>o.date===day&&beautyResource(o.courtId)?.staffId===beautyResource(c.id)?.staffId&&parseTime(s.time)<parseTime(o.time)+o.duration&&parseTime(o.time)<parseTime(s.time)+s.duration);if(target){if(target.courtId===c.id)return [];if(used.has(target.orderNumber!))return [];used.add(target.orderNumber!);return [{...s,time:target.time,duration:target.duration,courtId:c.id,courtName:c.name}];}}
      return [{...s,courtId:c.id,courtName:c.name}];
    });
  });
  const slots = slotsForDay(date);
  const firstDate = Object.keys(data.schedules)
    .filter(
      (key) => key.startsWith(venue.id + "/") && key.endsWith("/" + court.id),
    )
    .map((key) => key.split("/")[1])
    .sort()[0];
  const minimumDate =
    firstDate && firstDate < todayInTehran() ? firstDate : todayInTehran();
  const extrasTotal = availableServices.reduce(
    (sum, service) => sum + service.price * (extras[service.id] || 0),
    0,
  );
  function beginBooking(slot: ManagedSlot) {
    if(slot.courtId)setCourtId(slot.courtId);
    setExtras({});
    setCustomer({ firstName: "", lastName: "", phone: "" });
    setBooking({ slot, source: "phone" });
  }
  function editSlot(slot: ManagedSlot) {
    if(slot.courtId)setCourtId(slot.courtId);
    if (slot.state === "reserved") {
      setEditingOrder(slot);
      return;
    }
    setEditing(slot.time);
    setEditingRevision(revision);
    setStart(slot.time);
    const end = sessionEnd(slot);
    setEnd(
      String(Math.floor(end / 60)).padStart(2, "0") +
        ":" +
        String(end % 60).padStart(2, "0"),
    );
    setAmount(String(slot.price));
    setFormOpen(true);
  }
  async function updateVenue(next: Venue, form: HTMLFormElement) {
    try {
      await save(
        { type: "update-venue", venue: next },
        formRevisions.current.get(form) ?? revision,
      );
      setMessage("اطلاعات ذخیره شد.");
    } catch (error) {
      form.reset();
      notify(
        error instanceof Error ? error.message : "ذخیره انجام نشد.",
        "error",
      );
    } finally {
      formRevisions.current.delete(form);
    }
  }
  async function setSlotState(
    slot: ManagedSlot,
    state: ManagedSlot["state"],
    source?: ManagedSlot["source"],
    customer?: ManagedSlot["customer"],
    extras?: { id: string; quantity: number }[],
  ) {
    try {
      await save({
        type: "set-slot-state",
        venueId: venue.id,
        date,
        courtId: slot.courtId || court.id,
        time: slot.time,
        state,
        source,
        customer,
        extras,
      });
      setMessage("نوبت ذخیره شد.");
      return true;
    } catch (error) {
      notify(
        error instanceof Error ? error.message : "ذخیره انجام نشد.",
        "error",
      );
      return false;
    }
  }
  async function saveSlot(event: FormEvent) {
    event.preventDefault();
    let submitted = false;
    const minutes = (s: string) =>
      Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
    try {
      const next: ManagedSlot = {
        courtId: court.id,
        courtName: court.name,
        time: start,
        duration: minutes(end) - minutes(start),
        price: Number(amount),
        available: true,
        state: "open",
      };
      putSlot(slots, next, editing || undefined);
      submitted = true;
      await save(
        {
          type: "put-slot",
          venueId: venue.id,
          date,
          courtId: court.id,
          slot: next,
          originalTime: editing || undefined,
        },
        editingRevision,
      );
      setMessage("نوبت ذخیره شد.");
      setFormOpen(false);
    } catch (error) {
      if (submitted) setFormOpen(false);
      notify((error as Error).message, "error");
    }
  }
  return (
    <main
      className={"mixin-admin" + (embedded ? " mixin-embedded" : "")}
      dir="rtl"
    >
      <aside className="mixin-sidebar">
        <b>میکسین</b>
        <span>مدیریت سالن ورزشی</span>
        <nav aria-label="بخش های پنل">
          {[
            ["calendar", "تقویم و رزروها"],
            ["courts", "زمین ها"],
            ["profile", "اطلاعات سالن"],
          ].map(([id, label]) => (
            <button
              key={id}
              aria-current={section === id ? "page" : undefined}
              onClick={() => {
                setSection(id);
                setFormOpen(false);
                setMessage("");
              }}
            >
              {label}
            </button>
          ))}
        </nav>
        <a href="/" target="_blank">
          مشاهده ترب اسپورت
        </a>
      </aside>
      <div className="mixin-main">
        <header>
          <div>
            <p>پنل نمونه میکسین</p>
            <h1>
              {section === "calendar"
                ? "تقویم و رزروها"
                : section === "courts"
                  ? "زمین ها"
                  : "اطلاعات سالن"}
            </h1>
          </div>
          <label>
            سالن
            <select
              value={venue.id}
              onChange={(e) => {
                setVenueId(e.target.value);
                setFormOpen(false);
                setMessage("");
              }}
            >
              {supply.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
        </header>
        <p className="mixin-notice">
          داده ها آزمایشی اند و تقویم در سرور ذخیره می شود. پرداخت واقعی فعال
          نیست.
        </p>
        {!ready && (
          <p role="status">
            {error || "در حال دریافت تقویم..."}{" "}
            <button type="button" onClick={() => void refresh()}>
              تلاش دوباره
            </button>
          </p>
        )}
        {ready && !canEdit && (
          <form
            className="mixin-panel mixin-unlock"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await unlock(adminPassword);
                setAdminPassword("");
                setMessage("ویرایش پنل آزمایشی فعال شد.");
              } catch (error) {
                notify((error as Error).message, "error");
              }
            }}
          >
            <label>
              رمز پنل آزمایشی
              <input
                type="password"
                autoComplete="off"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                required
              />
            </label>
            <button className="mixin-primary">فعال کردن ویرایش</button>
            <small>مشاهده آزاد است؛ ویرایش به رمز آزمایشی نیاز دارد.</small>
          </form>
        )}
        {pending && (
          <span className="mx-sr-only" role="status">
            در حال ذخیره...
          </span>
        )}
        <ConfirmDialog open={!!blocking} title="بستن نوبت" message="این نوبت بسته شود؟ تا وقتی دوباره بازش نکنی قابل رزرو نیست." label="بستن نوبت" pending={pending} onClose={()=>setBlocking(null)} onConfirm={async()=>{if(blocking && await setSlotState(blocking,"closed")) setBlocking(null);}}/>
        <Modal
          open={!!cancelling}
          title="لغو رزرو"
          busy={pending}
          onClose={() => setCancelling(null)}
        >
          <form
            className="mx-order-detail-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (cancelling && (await setSlotState(cancelling, "open")))
                setCancelling(null);
            }}
          >
            {cancelling && (
              <SlotSummary court={venue.courts.find(c=>c.id===cancelling.courtId)||court} date={date} slot={cancelling} />
            )}
            <p>این رزرو لغو و نوبت دوباره آزاد شود؟</p>
            <FormActions
              label="لغو رزرو"
              danger
              pending={pending}
              onCancel={() => setCancelling(null)}
            />
          </form>
        </Modal>
        <fieldset
          className="mixin-editor"
          disabled={!ready || !canEdit || pending}
        >
          {section === "calendar" && (
            <>
              <SessionList
                venue={venue}
                court={court}
                date={date}
                minimumDate={minimumDate}
                slots={slots}
                beautyServiceId={beautyServiceId}
                beautyStaffIds={beautyStaffIds}
                onBeautySelection={(serviceId,staffIds)=>{setBeautyServiceId(serviceId);setBeautyStaffIds(staffIds);}}
                onViewBooking={slot=>{const person=beautyResource(slot.courtId||court.id)?.staffId;const match=venueOrders(data,venue.id).find(o=>o.date===date&&beautyResource(o.courtId)?.staffId===person&&Number(o.time.replace(':',''))<=Number(slot.time.replace(':',''))&&parseTime(o.time)+o.duration>parseTime(slot.time));if(match)setViewingBooking(match);}}
                summaryForDate={(day) =>
                  sessionSummary(slotsForDay(day))
                }
                onCourt={(id) => {
                  setCourtId(id);
                  setFormOpen(false);
                  setBooking(null);
                }}
                onDate={(day) => {
                  setDate(day);
                  setFormOpen(false);
                  setBooking(null);
                }}
                onBook={beginBooking}
                onEdit={editSlot}
                onBlock={setBlocking}
                onReopen={(slot) => void setSlotState(slot, "open")}
                onCancel={setCancelling}
                onAdd={
                  !embedded
                    ? () => {
                        setEditing(null);
                        setEditingRevision(revision);
                        setStart("13:00");
                        setEnd("14:00");
                        setAmount(String(venue.price));
                        setFormOpen(true);
                      }
                    : undefined
                }
              />
              <Modal open={!!viewingBooking} title="اطلاعات رزرو" onClose={()=>setViewingBooking(null)}>{viewingBooking&&<OrderDetails key={viewingBooking.orderNumber} slot={viewingBooking} venue={venue} pending={pending} onClose={()=>setViewingBooking(null)} onSave={async(action,message)=>{try{await save(action);setMessage(message);return true;}catch(e){notify((e as Error).message,'error');return false;}}}/>}</Modal>
              <Modal
                open={!!editingOrder}
                title="ویرایش رزرو"
                busy={pending}
                onClose={() => setEditingOrder(null)}
              >
                {editingOrder && (
                  <ReservationEditor
                    data={data}
                    slot={{ ...editingOrder, date, courtId: editingOrder.courtId || court.id }}
                    venue={venue}
                    pending={pending}
                    onClose={() => setEditingOrder(null)}
                    onSave={async (action, message) => {
                      try {
                        await save(action);
                        setMessage(message);
                        return true;
                      } catch (error) {
                        notify(
                          error instanceof Error
                            ? error.message
                            : "ذخیره انجام نشد.",
                          "error",
                        );
                        return false;
                      }
                    }}
                  />
                )}
              </Modal>
              {booking && (
                <Modal
                  open={!!booking}
                  title="ثبت رزرو"
                  busy={pending}
                  onClose={() => setBooking(null)}
                >
                  <form
                    className="mx-order-detail-form mx-manual-booking"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (
                        await setSlotState(
                          booking.slot,
                          "reserved",
                          booking.source,
                          customer,
                          Object.entries(extras)
                            .filter(([, quantity]) => quantity > 0)
                            .map(([id, quantity]) => ({ id, quantity })),
                        )
                      )
                        setBooking(null);
                    }}
                  >
                    <SlotSummary
                      court={venue.courts.find(c=>c.id===booking.slot.courtId)||court}
                      date={date}
                      slot={booking.slot}
                    />
                    <section className="mx-order-section">
                      <h3>روش ثبت</h3>
                      <div className="filter-chip-group">
                        <Choice
                          selected={booking.source === "phone"}
                          onClick={() =>
                            setBooking({ ...booking, source: "phone" })
                          }
                        >
                          تلفنی
                        </Choice>
                        <Choice
                          selected={booking.source === "onsite"}
                          onClick={() =>
                            setBooking({ ...booking, source: "onsite" })
                          }
                        >
                          حضوری
                        </Choice>
                      </div>
                    </section>
                    <section className="mx-order-section">
                      <h3>اطلاعات رزروکننده</h3>
                      <div className="mx-form-grid">
                        <label>
                          نام
                          <input
                            required
                            value={customer.firstName}
                            maxLength={50}
                            onChange={(e) =>
                              setCustomer({
                                ...customer,
                                firstName: e.target.value,
                              })
                            }
                          />
                        </label>
                        <label>
                          نام خانوادگی
                          <input
                            required
                            value={customer.lastName}
                            maxLength={70}
                            onChange={(e) =>
                              setCustomer({
                                ...customer,
                                lastName: e.target.value,
                              })
                            }
                          />
                        </label>
                        <label className="mx-form-full">
                          شماره موبایل
                          <NumberInput
                            required
                            grouped={false}
                            value={customer.phone}
                            onValue={(phone) =>
                              setCustomer({ ...customer, phone })
                            }
                            maxLength={11}
                          />
                        </label>
                      </div>
                    </section>
                    <BookingExtras
                      services={availableServices}
                      value={extras}
                      onChange={setExtras}
                      disabled={pending}
                    />
                    <dl className="mx-order-totals">
                      {extrasTotal > 0 && (
                        <>
                          <div>
                            <dt>هزینه خدمت</dt>
                            <dd>{price(booking.slot.price)}</dd>
                          </div>
                          <div>
                            <dt>تجهیزات و خدمات</dt>
                            <dd>{price(extrasTotal)}</dd>
                          </div>
                        </>
                      )}
                      <div>
                        <dt>مبلغ کل رزرو</dt>
                        <dd>{price(booking.slot.price + extrasTotal)}</dd>
                      </div>
                    </dl>
                    <FormActions
                      label="ثبت رزرو"
                      pending={pending}
                      onCancel={() => setBooking(null)}
                    />
                  </form>
                </Modal>
              )}
              {formOpen && (
                <Modal
                  open={formOpen}
                  title={editing ? "ویرایش نوبت" : "نوبت جدید"}
                  busy={pending}
                  onClose={() => setFormOpen(false)}
                >
                  <form
                    className="mixin-panel mixin-slot-form"
                    onSubmit={saveSlot}
                  >
                    <p className="mx-session-edit-context">
                      {court.name} - {dateLabel(date)}
                    </p>
                    <label>
                      شروع
                      <TimeInput
                        aria-label="شروع نوبت"
                        required
                        value={start}
                        onValue={setStart}
                      />
                    </label>
                    <label>
                      پایان
                      <TimeInput
                        aria-label="پایان نوبت"
                        endOfDay
                        required
                        value={end}
                        onValue={setEnd}
                      />
                    </label>
                    {!editing && (
                      <label>
                        قیمت (تومان)
                        <NumberInput
                          required
                          value={amount}
                          onValue={setAmount}
                        />
                      </label>
                    )}
                    <FormActions
                      label="ذخیره نوبت"
                      pending={pending}
                      onCancel={() => setFormOpen(false)}
                    />
                  </form>
                </Modal>
              )}
            </>
          )}
          {section === "profile" && (
            <form
              key={venue.id}
              className="mixin-panel mixin-profile"
              onFocusCapture={(e) => {
                if (!formRevisions.current.has(e.currentTarget))
                  formRevisions.current.set(e.currentTarget, revision);
              }}
              onSubmit={(event) => {
                event.preventDefault();
                const values = new FormData(event.currentTarget);
                updateVenue(
                  {
                    ...venue,
                    name: String(values.get("name")).trim(),
                    district: String(values.get("district")).trim(),
                    amenities: String(values.get("amenities"))
                      .split("،")
                      .map((v) => v.trim())
                      .filter(Boolean),
                  },
                  event.currentTarget,
                );
              }}
            >
              <h2>مشخصات سالن</h2>
              <label>
                نام سالن
                <input name="name" required defaultValue={venue.name} />
              </label>
              <label>
                نشانی و محدوده
                <input name="district" required defaultValue={venue.district} />
              </label>
              <label>
                امکانات سالن
                <input
                  name="amenities"
                  defaultValue={venue.amenities.join("، ")}
                />
                <small>موارد را با «،» جدا کن.</small>
              </label>
              <button className="mixin-primary">ذخیره اطلاعات</button>
            </form>
          )}
          {section === "courts" && (
            <div className="mixin-courts">
              {venue.courts.map((c) => (
                <form
                  className="mixin-panel mixin-profile"
                  onFocusCapture={(e) => {
                    if (!formRevisions.current.has(e.currentTarget))
                      formRevisions.current.set(e.currentTarget, revision);
                  }}
                  key={c.id}
                  onSubmit={(event) => {
                    event.preventDefault();
                    const values = new FormData(event.currentTarget);
                    updateVenue(
                      {
                        ...venue,
                        courts: venue.courts.map((item) =>
                          item.id === c.id
                            ? {
                                ...item,
                                name: String(values.get("name")).trim(),
                                surface: String(values.get("surface")),
                                indoor: values.get("indoor") === "on",
                              }
                            : item,
                        ),
                      },
                      event.currentTarget,
                    );
                  }}
                >
                  <h2>
                    {sportLabel(c.sport)} - {c.name}
                  </h2>
                  <label>
                    نام زمین
                    <input name="name" required defaultValue={c.name} />
                  </label>
                  <label>
                    نوع کف
                    <select name="surface" defaultValue={c.surface}>
                      {(c.sport === "padel"
                        ? ["چمن مصنوعی"]
                        : ["خاک رس", "هاردکورت", "چمن مصنوعی"]
                      ).map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <label className="mixin-check">
                    <input
                      name="indoor"
                      type="checkbox"
                      defaultChecked={c.indoor}
                    />
                    سرپوشیده
                  </label>
                  <button className="mixin-primary">ذخیره زمین</button>
                </form>
              ))}
            </div>
          )}
        </fieldset>
      </div>
    </main>
  );
}

function SlotSummary({
  court,
  date,
  slot,
}: {
  court: Venue["courts"][number];
  date: string;
  slot: ManagedSlot;
}) {
  return (
    <section className="mx-order-overview">
      <div className="mx-order-heading">
        <Icon name={court.id.startsWith("beauty~") ? "user" : "field"} size={22} />
        <h3>{court.name}</h3>
      </div>
      <div className="mx-order-when">
        <span>
          <Icon name="calendar" size={18} />
          {dateLabel(date)}
        </span>
        <span>
          <Icon name="clock" size={18} />
          <b dir="ltr">
            {clockLabel(minutesOf(slot.time))}{!court.id.startsWith("beauty~") && <> - {clockLabel(sessionEnd(slot))}</>}
          </b>
          {!court.id.startsWith("beauty~") && <small>({number(slot.duration)} دقیقه)</small>}
        </span>
      </div>
    </section>
  );
}
