"use client";
import { useState } from "react";
import { number, price, type Venue } from "../../lib/sport/catalog";
import { serviceCatalog, type ClubService } from "../../lib/sport/mixin-model";
import type { InventoryAction } from "../../lib/sport/inventory-actions";
import { requestId } from "../../lib/shared/request-id";
import { Choice, NumberInput } from "./controls";
import Modal, { FormActions } from "./modal";
import Icon from "../sport/icon";

export default function Services({ venue, pending, onSave, onSettings }: {
  venue: Venue;
  pending: boolean;
  onSave: (a: InventoryAction, m: string) => Promise<boolean>;
  onSettings: () => void;
}) {
  const [editing, setEditing] = useState<ClubService | null>(null);
  const [amount, setAmount] = useState("");
  const [capacity, setCapacity] = useState("");
  const [ids, setIds] = useState<string[]>([]);
  const offered = serviceCatalog.filter(s => venue.amenities.includes(s.name));
  const update = (service: ClubService, message = "تنظیمات خدمت ذخیره شد.") => onSave({
    type: "services", venueId: venue.id,
    services: [...(venue.services || []).filter(s => s.name !== service.name), service],
  }, message);
  function begin(item: typeof serviceCatalog[number], service?: ClubService, activate = false) {
    setEditing(service ? {...service, enabled: activate || service.enabled} : { ...item, id:"service-" + requestId(), price:0, enabled:true });
    setAmount(service ? String(service.price) : "");
    setCapacity(service?.capacity !== undefined ? String(service.capacity) : "");
    setIds(service?.courtIds?.length ? [...service.courtIds] : venue.courts.map(c=>c.id));
  }
  return <>
    <div className="mx-panel-title mx-courts-heading mx-services-heading">
      <h2>تجهیزات و خدمات جانبی</h2>
      <span className="mx-badge">{number(offered.length)} خدمت</span>
      <button type="button" className="mx-outline" onClick={onSettings}><Icon name="settings" size={18}/>ویرایش امکانات</button>
    </div>
    {!offered.length && <section className="mixin-panel mx-empty mx-services-empty">
      <Icon name="services" size={38}/>
      <h2>هنوز خدمتی انتخاب نکرده ای</h2>
      <p>اجاره راکت، سبد توپ یا توپ جمع کن را در امکانات سالن انتخاب کن؛ بعد اینجا قیمت و موجودی را ثبت کن.</p>
      <button type="button" className="mixin-primary" onClick={onSettings}><Icon name="plus" size={18}/>انتخاب امکانات</button>
    </section>}
    <div className="mx-services-grid">
      {offered.map(item=>{
        const service = venue.services?.find(s=>s.name===item.name);
        const complete = !!service && (item.name === "توپ جمع کن" || service.capacity !== undefined) && venue.courts.length>0;
        const courts = service?.courtIds?.length ? venue.courts.filter(c=>service.courtIds!.includes(c.id)) : venue.courts;
        const unit = item.unit === "each" ? "برای هر عدد" : "برای هر سانس";
        return <article className="mx-service-card" key={item.name}>
          <header>
            <div className="mx-service-name"><span className="mx-service-symbol"><Icon name={item.name === "اجاره راکت" ? "racket" : item.name === "سبد توپ" ? "ball" : "user"} size={22}/></span><h3>{item.name}</h3></div>
            <button className={"mx-toggle " + (service?.enabled ? "on" : "")} type="button" role="switch" aria-checked={!!service?.enabled} aria-label={"فعال بودن " + item.name} disabled={pending || !venue.courts.length} onClick={()=>{
              if (service?.enabled) void update({...service,enabled:false},"خدمت غیرفعال شد.");
              else if (!complete) begin(item,service,true);
              else void update({...service!,enabled:true}, "خدمت فعال شد.");
            }}><span/>{service?.enabled ? "فعال" : "غیرفعال"}</button>
          </header>
          <dl className="mx-service-facts">
            <div><dt>قیمت</dt><dd className="mx-service-price">{service ? price(service.price) : "ثبت نشده"}<small>{unit}</small></dd></div>
            {item.name !== "توپ جمع کن" && <div><dt>تعداد موجود</dt><dd>{service?.capacity !== undefined ? `${number(service.capacity)} عدد` : "ثبت نشده"}</dd></div>}
          </dl>
          <div className="mx-service-courts"><span>زمین های مرتبط</span>
            {!service ? <p>بعد از تعیین قیمت انتخاب کن.</p> : !courts.length ? <p>هنوز زمینی ثبت نشده.</p> : <div className="mx-service-court-tags">{courts.slice(0,2).map(c=><span className="mx-badge" key={c.id}>{c.name}</span>)}{courts.length>2 && <span className="mx-badge" title={courts.slice(2).map(c=>c.name).join("، ")}>+{number(courts.length-2)} زمین دیگر</span>}</div>}
          </div>
          <footer><button type="button" className={service ? "mx-outline" : "mixin-primary"} disabled={pending} onClick={()=>begin(item,service)} aria-label={(service ? "ویرایش " : "تنظیم ")+item.name}><Icon name={service ? "edit" : "plus"} size={18}/>{service ? "ویرایش خدمت" : "قیمت و موجودی"}</button></footer>
        </article>;
      })}
    </div>
    <Modal open={!!editing} title={editing?.name || "ویرایش خدمت"} busy={pending} onClose={()=>setEditing(null)}>
      {editing && <form className="mx-editor-form mx-service-editor" onSubmit={async event=>{
        event.preventDefault();
        const {capacity:previousCapacity,...base} = editing;
        const service = {...base,price:Number(amount),...(editing.name === "توپ جمع کن" ? {} : {capacity:Number(capacity)}),courtIds:ids};
        if(await update(service)) setEditing(null);
      }}>
        <section className="mx-service-form-section">
          <div className="mx-service-editor-fields">
            <label>قیمت (تومان)<NumberInput value={amount} onValue={setAmount} required aria-describedby="mx-service-price-unit"/></label>
            {editing.name !== "توپ جمع کن" && <label>تعداد موجود<NumberInput value={capacity} onValue={setCapacity} grouped={false} required/></label>}
          </div>
          <p id="mx-service-price-unit" className="mx-muted">{editing.unit === "each" ? "قیمت برای اجاره یک راکت است." : "قیمت برای استفاده در یک سانس است."}</p>
        </section>
        <fieldset className="mx-service-form-section">
          <legend>در کدام زمین ها ارائه می شود؟</legend>
          {venue.courts.length ? <div className="mx-choice-row">{venue.courts.map(c=><Choice key={c.id} selected={ids.includes(c.id)} onClick={()=>setIds(ids.includes(c.id) ? ids.filter(id=>id!==c.id) : [...ids,c.id])}>{c.name}</Choice>)}</div> : <p className="mx-muted">ابتدا در بخش زمین ها، یک زمین اضافه کن.</p>}
        </fieldset>
        <section className="mx-service-form-section mx-service-visibility">
          <div><h3>نمایش هنگام رزرو</h3><p className="mx-muted">کاربر بتواند این خدمت را به رزرو اضافه کند.</p></div>
          <button type="button" className={"mx-toggle "+(editing.enabled ? "on" : "")} role="switch" aria-checked={editing.enabled} aria-label="نمایش خدمت هنگام رزرو" onClick={()=>setEditing({...editing,enabled:!editing.enabled})}><span/>{editing.enabled ? "فعال" : "غیرفعال"}</button>
        </section>
        <FormActions label="ذخیره خدمت" pending={pending} disabled={!amount || (editing.name !== "توپ جمع کن" && (capacity === "" || Number(capacity)<0 || Number(capacity)>10000)) || Number(amount)<0 || !ids.length} onCancel={()=>setEditing(null)}/>
      </form>}
    </Modal>
  </>;
}
