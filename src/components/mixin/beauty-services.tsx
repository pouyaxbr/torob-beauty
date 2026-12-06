"use client";
import { useState } from "react";
import type { Venue } from "../../lib/sport/catalog";
import { number, price } from "../../lib/sport/catalog";
import { beautySetup, beautyServiceOptions } from "../../lib/beauty/mixin";
import { categories, type Audience } from "../../lib/beauty/catalog";
import type { InventoryAction } from "../../lib/sport/inventory-actions";
import { Choice } from "./controls";
import Modal, { ConfirmDialog, FormActions } from "./modal";
import Icon from "../sport/icon";
import CategoryIcon from "../beauty/category-icon";
// Reuses Services' cards and modal controls; prices remain in WeeklyCalendar.
export default function BeautyServices({
  venue,
  pending,
  onSave,
  onCalendar,
}: {
  venue: Venue;
  pending: boolean;
  onSave: (a: InventoryAction, m: string) => Promise<boolean>;
  onCalendar: () => void;
}) {
  const setup = beautySetup(venue.beauty),
    accepted = setup.audiences || [setup.audience],
    options = beautyServiceOptions(accepted),
    defined = options.filter((s) => setup.serviceIds.includes(s.id));
  const [deleting,setDeleting]=useState<string|null>(null);
  const [viewAudience,setViewAudience]=useState<Audience>(setup.audience);
  const visible = defined.filter(s=>accepted.length===1 || s.audiences.includes(viewAudience));
  const [open, setOpen] = useState(false),
    [selected, setSelected] = useState<string[]>([]);
  const save = (patch: Partial<typeof setup>, message: string) =>
    onSave(
      {
        type: "beauty-setup",
        venueId: venue.id,
        setup: { ...setup, ...patch },
      },
      message,
    );
  function begin() {
    setSelected([...setup.serviceIds]);
    setOpen(true);
  }
  return (
    <>
      <div className="mx-panel-title mx-courts-heading mx-services-heading">
        <h2>خدمات سالن</h2>
        <span className="mx-badge">{number(visible.length)} خدمت</span>
        <button type="button" className="mixin-primary" onClick={begin}>
          <Icon name="plus" size={18} />
          افزودن خدمات
        </button>
      </div>
      {accepted.length>1 && <div className="mx-choice-row mx-beauty-audience">
        {accepted.map(a=><Choice key={a} selected={viewAudience===a} onClick={()=>setViewAudience(a)}>{a==="women"?"خدمات بانوان":"خدمات آقایان"}</Choice>)}
      </div>}
      {!visible.length && (
        <section className="mixin-panel mx-empty mx-services-empty">
          <Icon name="services" size={38} />
          <h2>هنوز خدمتی انتخاب نکرده ای</h2>
          <p>
            خدمات سالن را انتخاب کن؛ قیمت و ساعت های ارائه را در تقویم مشخص می
            کنی.
          </p>
          <button type="button" className="mixin-primary" onClick={begin}>
            <Icon name="plus" size={18} />
            افزودن خدمات
          </button>
        </section>
      )}
      <div className="mx-services-grid">
        {visible.map((s) => {
          const category = categories.find((c) => c.id === s.category)!,
            enabled = !setup.disabledServiceIds.includes(s.id),
            calendars = setup.calendars.filter((c) =>
              c.serviceIds.includes(s.id),
            ),
            amounts = calendars.flatMap((c) =>
              c.rows.flatMap((r) =>
                r.days.map((d) => r.dayPrices?.[String(d)] ?? r.price),
              ),
            );
          const minimum = Math.min(...amounts),
            maximum = Math.max(...amounts);
          return (
            <article className="mx-service-card" key={s.id}>
              <header>
                <div className="mx-service-name">
                  <span className="mx-service-symbol">
                    <CategoryIcon category={category.id} size={22} />
                  </span>
                  <h3>{s.label}</h3>
                </div>
                <button
                  className={"mx-toggle " + (enabled ? "on" : "")}
                  role="switch"
                  type="button"
                  aria-checked={enabled}
                  aria-label={"فعال بودن " + s.label}
                  disabled={pending}
                  onClick={() =>
                    void save(
                      {
                        disabledServiceIds: enabled
                          ? [...setup.disabledServiceIds, s.id]
                          : setup.disabledServiceIds.filter(
                              (id) => id !== s.id,
                            ),
                      },
                      enabled ? "خدمت غیرفعال شد." : "خدمت فعال شد.",
                    )
                  }
                >
                  <span />
                  {enabled ? "فعال" : "غیرفعال"}
                </button>
              </header>
              <dl className="mx-service-facts">
                <div>
                  <dt>قیمت</dt>
                  <dd className="mx-service-price">
                    {amounts.length
                      ? minimum === maximum
                        ? price(minimum)
                        : `${number(minimum)} تا ${price(maximum)}`
                      : "در تقویم مشخص کن"}
                  </dd>
                </div>
              </dl>
              <div className="mx-service-courts">
                <span>تقویم های مرتبط</span>
                <div className="mx-service-court-tags">
                  {calendars.length ? (
                    calendars.slice(0, 2).map((c) => (
                      <span className="mx-badge" key={c.id}>
                        {c.name}
                      </span>
                    ))
                  ) : (
                    <span className="mx-muted">متصل نیست</span>
                  )}
                </div>
              </div>
              <div className="mx-service-courts">
                <span>متخصص های مرتبط</span>
                <div className="mx-service-court-tags">{setup.staff.filter(person=>calendars.some(c=>c.staffIds.includes(person.id))).map(person=><span key={person.id} className="mx-badge">{person.name}</span>)}
                {!setup.staff.some(person=>calendars.some(c=>c.staffIds.includes(person.id))) && <span className="mx-muted">متصل نیست</span>}</div>
              </div>
              <footer className="mx-beauty-service-actions">
                <button type="button" className="mx-outline" onClick={onCalendar}>
                  <Icon name="calendar" size={18} />
                  مدیریت تقویم
                </button>
                <button type="button" className="mx-outline mx-ground-delete" aria-label={"حذف " + s.label} title="حذف خدمت" disabled={pending} onClick={()=>setDeleting(s.id)}><Icon name="trash" size={18}/></button>
              </footer>
            </article>
          );
        })}
      </div>
      <ConfirmDialog open={!!deleting} title="حذف خدمت" label="حذف خدمت" pending={pending}
        message={setup.calendars.some(c=>c.serviceIds.includes(deleting || "")) ? "این خدمت به تقویم متصل است. اول اتصالش را از تقویم بردار؛ برای توقف نوبت دهی می توانی خدمت را غیرفعال کنی." : `خدمت «${options.find(s=>s.id===deleting)?.label || ""}» حذف شود؟`}
        disabled={setup.calendars.some(c=>c.serviceIds.includes(deleting || ""))} onClose={()=>setDeleting(null)}
        onConfirm={async()=>{if(deleting && await onSave({type:"delete-beauty-service",venueId:venue.id,serviceId:deleting},"خدمت حذف شد."))setDeleting(null);}}/>
      <Modal
        open={open}
        title="افزودن خدمات"
        busy={pending}
        onClose={() => setOpen(false)}
      >
        <form
          className="mx-editor-form mx-service-editor"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await save(
                {
                  serviceIds: selected,
                  disabledServiceIds: setup.disabledServiceIds.filter((id) =>
                    selected.includes(id),
                  ),
                },
                "خدمات سالن ذخیره شدند.",
              )
            )
              setOpen(false);
          }}
        >
          {categories
            .filter((c) => options.some((s) => s.category === c.id && (accepted.length===1 || s.audiences.includes(viewAudience))))
            .map((category) => (
              <fieldset className="mx-service-form-section" key={category.id}>
                <legend>{category.label}</legend>
                <div className="mx-choice-row">
                  {options
                    .filter((s) => s.category === category.id && (accepted.length===1 || s.audiences.includes(viewAudience)))
                    .map((s) => (
                      <Choice
                        key={s.id}
                        selected={selected.includes(s.id)}
                        disabled={setup.calendars.some((c) =>
                          c.serviceIds.includes(s.id),
                        )}
                        onClick={() =>
                          setSelected(
                            selected.includes(s.id)
                              ? selected.filter((id) => id !== s.id)
                              : [...selected, s.id],
                          )
                        }
                      >
                        {s.label}
                      </Choice>
                    ))}
                </div>
              </fieldset>
            ))}
          <FormActions
            label="ذخیره خدمات"
            pending={pending}
            disabled={!selected.length}
            onCancel={() => setOpen(false)}
          />
        </form>
      </Modal>
    </>
  );
}
