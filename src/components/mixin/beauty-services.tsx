"use client";
import { useState } from "react";
import type { Venue } from "../../lib/booking/catalog";
import { number, price } from "../../lib/booking/catalog";
import { beautySetup, beautyServiceOptions, type BeautyOffering } from "../../lib/beauty/mixin";
import {weekdays} from "../../lib/booking/calendar";
import { categories, availableForNewSetup, serviceLabelForAudience, type Audience } from "../../lib/beauty/catalog";
import type { InventoryAction } from "../../lib/booking/inventory-actions";
import { Choice, NumberInput, TimeInput } from "./controls";
import { nailOptionsFor } from "../../lib/beauty/nail-extras";
import ServiceAddOns from "./service-add-ons";
import Modal, { ConfirmDialog, FormActions } from "./modal";
import Icon from "../discovery/icon";
import CategoryIcon from "../beauty/category-icon";
// Reuses the existing service cards and modal controls.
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
  const [editing,setEditing]=useState<string|null>(null);
  const [offers,setOffers]=useState<BeautyOffering[]>([]);
  const [addOnService,setAddOnService]=useState<(typeof options)[number] | null>(null);
  function editService(id: string) {
    setOffers((setup.offerings || []).filter(o => o.serviceId === id).map(o => ({...o})));
    setEditing(id);
  }
  const [deleting,setDeleting]=useState<string|null>(null);
  const [viewAudience,setViewAudience]=useState<Audience>(setup.audience);
  const visible = defined.filter(s => !s.legacy && s.audiences.includes(viewAudience))
    .map(s => ({ ...s, label: serviceLabelForAudience(s, viewAudience) }));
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
      {!setup.scheduleMode&&setup.calendars.length>0&&<div className="beauty-information"><p>برای فعال شدن برنامه جدید، قیمت و مدت خدمات را مشخص کن و بعد ساعت کاری را در تقویم ذخیره کن. تا آن زمان، نوبت‌ها با برنامه قبلی نمایش داده می‌شوند.</p></div>}
      {accepted.length>1 && <div className="mx-choice-row mx-beauty-audience">
        {accepted.map(a=><Choice key={a} selected={viewAudience===a} onClick={()=>setViewAudience(a)}>{a==="women"?"خدمات بانوان":"خدمات آقایان"}</Choice>)}
      </div>}
      {!visible.length && (
        <section className="mixin-panel mx-empty mx-services-empty">
          <Icon name="services" size={38} />
          <h2>هنوز خدمتی انتخاب نکرده ای</h2>
          <p>
            خدمات سالن را انتخاب کن؛ قیمت، مدت و متخصص هر خدمت را همین‌جا مشخص کن.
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
            extraCount = nailOptionsFor(setup.nailExtras,s.id).length,
            calendars = setup.calendars.filter((c) =>
              c.serviceIds.includes(s.id),
            ),
            amounts = calendars.flatMap((c) =>
              c.rows.flatMap((r) =>
                r.days.map((d) => r.dayPrices?.[String(d)] ?? r.price),
              ),
            );
          const definedOffers=(setup.offerings||[]).filter(o=>o.serviceId===s.id);
          if(definedOffers.length)amounts.splice(0,amounts.length,...definedOffers.flatMap(o=>[o.price,...(o.priceRules||[]).map(r=>r.price)]));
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
                      : "قیمت را مشخص کن"}
                  </dd>
                </div>
              </dl>
              <div className="mx-service-courts">
                <span>مدت خدمت</span>
                <div className="mx-service-court-tags">
                  {definedOffers.length ? <span className="mx-badge">{number(Math.min(...definedOffers.map(o=>o.duration)))}{Math.min(...definedOffers.map(o=>o.duration))!==Math.max(...definedOffers.map(o=>o.duration))?" تا "+number(Math.max(...definedOffers.map(o=>o.duration))):""} دقیقه</span> : <span className="mx-muted">مشخص نشده</span>}
                </div>
              </div>
              <div className="mx-service-courts">
                <span>متخصص های مرتبط</span>
                <div className="mx-service-court-tags">{setup.staff.filter(person=>definedOffers.some(o=>o.staffId===person.id) || (!setup.scheduleMode&&calendars.some(c=>c.staffIds.includes(person.id)))).map(person=><span key={person.id} className="mx-badge">{person.name}</span>)}
                {!setup.staff.some(person=>definedOffers.some(o=>o.staffId===person.id)||(!setup.scheduleMode&&calendars.some(c=>c.staffIds.includes(person.id)))) && <span className="mx-muted">متصل نیست</span>}</div>
              </div>
              <footer className="mx-beauty-service-actions">
                <button type="button" className="mx-outline mx-addon-entry" onClick={()=>setAddOnService(s)}>
                  <Icon name="plus" size={18}/><span>افزودنی‌ها</span>{extraCount>0&&<span className="mx-badge">{number(extraCount)}</span>}
                </button>
                <button type="button" className="mx-outline" aria-label={"ویرایش خدمت " + s.label} title="ویرایش خدمت"
                  onClick={()=>editService(s.id)}>
                  <Icon name="edit" size={18}/>
                </button>
                <button type="button" className="mx-outline mx-ground-delete" aria-label={"حذف " + s.label} title="حذف خدمت" disabled={pending} onClick={()=>setDeleting(s.id)}><Icon name="trash" size={18}/></button>
              </footer>
            </article>
          );
        })}
      </div>
      {addOnService && <ServiceAddOns service={addOnService} config={setup.nailExtras || []} pending={pending}
        onSave={items=>save({nailExtras:items},"افزودنی‌ها ذخیره شدند.")} onClose={()=>setAddOnService(null)} />}
      <Modal open={!!editing} title={"قیمت و مدت "+(options.find(s=>s.id===editing)?.label||"")} busy={pending} onClose={()=>setEditing(null)}>
        <form className="mx-editor-form" onSubmit={async e=>{e.preventDefault();if(await save({offerings:[...(setup.offerings||[]).filter(o=>o.serviceId!==editing),...offers]},"قیمت و مدت خدمت ذخیره شد."))setEditing(null);}}>
          <p className="mx-muted">متخصصان این خدمت را انتخاب کن و برای هر نفر قیمت و مدت را مشخص کن. ساعت حضور در تقویم ثبت می‌شود.</p>
          <div className="mx-choice-row">{setup.staff.filter(p=>p.active).map(person=><Choice key={person.id} selected={offers.some(o=>o.staffId===person.id)} onClick={()=>setOffers(offers.some(o=>o.staffId===person.id)?offers.filter(o=>o.staffId!==person.id):[...offers,{serviceId:editing!,staffId:person.id,price:0,duration:60}])}>{person.name}</Choice>)}</div>
          {!setup.staff.length&&<p>اول یک متخصص به سالن اضافه کن.</p>}
          {offers.map(o=><section className="mx-working-row" key={o.staffId}><strong>{setup.staff.find(p=>p.id===o.staffId)?.name}</strong><div className="mx-form-grid"><label>قیمت (تومان)<NumberInput required value={o.price||''} onValue={value=>setOffers(offers.map(v=>v.staffId===o.staffId?{...v,price:Number(value)}:v))}/></label><label>مدت (دقیقه)<NumberInput required grouped={false} value={o.duration||''} onValue={value=>setOffers(offers.map(v=>v.staffId===o.staffId?{...v,duration:Number(value)}:v))}/></label></div><details className="mx-price-rules"><summary>قیمت متفاوت برای بعضی ساعت‌ها</summary><p className="mx-muted">قیمت پایه برای بقیه ساعت‌هاست. قیمت هر نوبت با ساعت شروع آن مشخص می‌شود.</p>{(o.priceRules||[]).map((rule,index)=><section className="mx-working-row" key={index}><div className="mx-form-grid"><label>از ساعت<TimeInput required value={rule.start} onValue={start=>setOffers(offers.map(v=>v.staffId===o.staffId?{...v,priceRules:v.priceRules!.map((r,j)=>j===index?{...r,start}:r)}:v))}/></label><label>تا ساعت<TimeInput required endOfDay value={rule.end} onValue={end=>setOffers(offers.map(v=>v.staffId===o.staffId?{...v,priceRules:v.priceRules!.map((r,j)=>j===index?{...r,end}:r)}:v))}/></label><label>قیمت (تومان)<NumberInput required value={rule.price||''} onValue={price=>setOffers(offers.map(v=>v.staffId===o.staffId?{...v,priceRules:v.priceRules!.map((r,j)=>j===index?{...r,price:Number(price)}:r)}:v))}/></label></div><div className="mx-choice-row">{weekdays.map(d=><Choice key={d.id} selected={rule.days.includes(d.id)} onClick={()=>setOffers(offers.map(v=>v.staffId===o.staffId?{...v,priceRules:v.priceRules!.map((r,j)=>j===index?{...r,days:r.days.includes(d.id)?r.days.filter(day=>day!==d.id):[...r.days,d.id]}:r)}:v))}>{d.label}</Choice>)}</div><button type="button" className="mx-outline mx-ground-delete" aria-label="حذف بازه قیمت" onClick={()=>setOffers(offers.map(v=>v.staffId===o.staffId?{...v,priceRules:v.priceRules!.filter((_,j)=>j!==index)}:v))}><Icon name="trash" size={18}/></button></section>)}<button type="button" className="mx-outline" onClick={()=>setOffers(offers.map(v=>v.staffId===o.staffId?{...v,priceRules:[...(v.priceRules||[]),{start:'16:00',end:'20:00',days:[0,1,2,3,4,5,6],price:v.price}]}:v))}><Icon name="plus" size={18}/>افزودن بازه</button></details></section>)}
          <FormActions label="ذخیره خدمت" pending={pending} disabled={!offers.length||offers.some(o=>!o.price||!o.duration)} onCancel={()=>setEditing(null)}/>
        </form>
      </Modal>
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
                  nailExtras: setup.nailExtras?.filter(option => selected.includes(option.serviceId)),
                  offerings:(setup.offerings||[]).filter(o=>selected.includes(o.serviceId)),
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
                    .filter((s) => s.category === category.id && !s.legacy && (availableForNewSetup(s,accepted.length===1 ? accepted : [viewAudience]) || setup.serviceIds.includes(s.id)) && (accepted.length===1 || s.audiences.includes(viewAudience)))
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
                        {serviceLabelForAudience(s, viewAudience)}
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
