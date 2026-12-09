"use client";

import { useState } from "react";
import { number, price } from "../../lib/booking/catalog";
import { nailOptionsFor, nailTemplatesFor, type NailExtraConfig } from "../../lib/beauty/nail-extras";
import { requestId } from "../../lib/shared/request-id";
import Icon from "../discovery/icon";
import { NumberInput } from "./controls";
import Modal, { ConfirmDialog, FormActions } from "./modal";

type Option = ReturnType<typeof nailOptionsFor>[number];
type Draft = { option: string; id: string; name: string; price: string; unit: "session" | "each" };

export default function ServiceAddOns({ service, config, pending, onSave, onClose }: {
  service: { id: string; label: string };
  config: NailExtraConfig[];
  pending: boolean;
  onSave: (items: NailExtraConfig[]) => Promise<boolean>;
  onClose: () => void;
}) {
  const options = nailOptionsFor(config, service.id);
  const templates = nailTemplatesFor(service.id);
  const [draft,setDraft] = useState<Draft | null>(null);
  const [removing,setRemoving] = useState<Option | null>(null);
  const unused = templates.filter(template=>!options.some(option=>option.id===template.id));
  const unitLabel = (unit: Option["unit"]) => unit === "each" ? templates.length ? "هر ناخن" : "هر عدد" : "هر نوبت";

  function add() {
    setDraft({option:unused.length ? "" : "custom",id:"",name:"",price:"",unit:"session"});
  }
  function edit(item: Option) {
    setDraft({option:item.id.startsWith("custom-") ? "custom" : item.id,id:item.id,name:item.name,price:String(item.price),unit:item.unit});
  }
  function matches(id: string, item: NailExtraConfig) {
    return item.serviceId === service.id && (item.id === id || (id==="wet-pedicure" && item.id==="foot-scrub"));
  }

  return <>
    <Modal open title={draft ? draft.id ? "ویرایش افزودنی" : "افزودن گزینه" : "افزودنی‌های " + service.label}
      busy={pending} onClose={draft ? ()=>setDraft(null) : onClose}
      footer={!draft && <button type="button" className="mixin-primary mx-addon-add" disabled={pending} onClick={add}>
        <Icon name="plus" size={18}/>افزودن گزینه
      </button>}>
      {draft ? <form className="mx-editor-form mx-addon-form" onSubmit={async event=>{
        event.preventDefault();
        const isCustom=draft.option==="custom";
        if (!draft.option || (isCustom && draft.name.trim().length<2) || draft.price==="") return;
        const id=isCustom ? draft.id || "custom-"+requestId() : draft.option;
        const item={id,serviceId:service.id,price:Number(draft.price),...(isCustom ? {name:draft.name.trim(),unit:draft.unit} : {})};
        if(await onSave([...config.filter(row=>!matches(id,row)),item]))setDraft(null);
      }}>
        {!draft.id && templates.length>0 && <label>نوع افزودنی
          <select value={draft.option} required onChange={event=>setDraft({...draft,option:event.target.value})}>
            <option value="" disabled>انتخاب کنید</option>
            {unused.map(template=><option key={template.id} value={template.id}>{template.label}</option>)}
            <option value="custom">سایر</option>
          </select>
        </label>}
        {draft.option==="custom" && <label>نام افزودنی
          <input required maxLength={60} value={draft.name} onChange={event=>setDraft({...draft,name:event.target.value})} />
        </label>}
        {draft.option && <label>مبلغ {unitLabel(templates.find(template=>template.id===draft.option)?.unit ?? draft.unit)} (تومان)
          <NumberInput required value={draft.price} onValue={value=>setDraft({...draft,price:value})}/>
        </label>}
        {draft.option==="custom" && templates.length>0 && <label>واحد
          <select value={draft.unit} onChange={event=>setDraft({...draft,unit:event.target.value==="each"?"each":"session"})}>
            <option value="session">هر نوبت</option><option value="each">هر ناخن</option>
          </select>
        </label>}
        <FormActions label="ذخیره افزودنی" onCancel={()=>setDraft(null)} pending={pending}
          disabled={!draft.option || draft.price==="" || (draft.option==="custom" && draft.name.trim().length<2)} />
      </form> : <div className="mx-addon-manager">
        {options.length>0 && <span className="mx-muted">{number(options.length)} افزودنی فعال</span>}
        {options.length ? <ul className="mx-addon-list">
          {options.map(item=><li key={item.id}>
            <div><strong>{item.name}</strong><span>{price(item.price)} / {unitLabel(item.unit)}</span></div>
            <div className="mx-addon-actions">
              <button type="button" className="mx-outline" aria-label={"ویرایش " + item.name} disabled={pending} onClick={()=>edit(item)}><Icon name="edit" size={18}/></button>
              <button type="button" className="mx-outline mx-ground-delete" aria-label={"حذف " + item.name} disabled={pending} onClick={()=>setRemoving(item)}><Icon name="trash" size={18}/></button>
            </div>
          </li>)}
        </ul> : <section className="mx-empty mx-addon-empty"><Icon name="services" size={30}/><h3>هنوز افزودنی تعریف نکردی</h3></section>}
      </div>}
    </Modal>
    <ConfirmDialog open={Boolean(removing)} title="حذف افزودنی" label="حذف" message={removing ? "«"+removing.name+"» از رزروهای جدید برداشته شود؟" : ""}
      pending={pending} onClose={()=>setRemoving(null)} onConfirm={async()=>{
        if(removing && await onSave(config.filter(item=>!matches(removing.id,item))))setRemoving(null);
      }} />
  </>;
}
