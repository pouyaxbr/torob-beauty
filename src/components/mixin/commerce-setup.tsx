"use client";
import { useState } from "react";
import type { Venue } from "../../lib/booking/catalog";
import type { InventoryAction } from "../../lib/booking/inventory-actions";
import {connectedGateways,gatewayLabels,type GatewayType} from "../../lib/booking/payment-gateways";
import {Choice} from "./controls";
import Modal from "./modal";
import Icon from "../discovery/icon";
export default function CommerceSetup({venue,pending,onSave}:{venue:Venue;pending:boolean;onSave:(a:InventoryAction,m:string)=>Promise<boolean>}) {
  const [step,setStep]=useState<"enamad"|"gateway"|null>(null);
  const [gatewayTypes,setGatewayTypes]=useState<GatewayType[]>(connectedGateways(venue));
  const enamad=!!venue.commerceReadiness?.enamadVerified,gateway=!!venue.commerceReadiness?.gatewayVerified;
  return <><details className="mx-publication-requirements"><summary>پیش نیازهای دریافت وجه</summary>
    <div className="mx-commerce-options">
      <button type="button" className="mx-outline" onClick={()=>setStep("enamad")}><Icon name="check" size={20}/><span>اینماد</span><span className={"mx-badge "+(enamad ? "success" : "")}>{enamad ? "تایید آزمایشی" : "شروع"}</span><Icon name="chevron" size={16} style={{transform:"rotate(180deg)"}}/></button>
      <button type="button" className="mx-outline" onClick={()=>{setGatewayTypes(connectedGateways(venue));setStep("gateway");}}><Icon name="payment" size={20}/><span>اتصال درگاه</span><span className={"mx-badge "+(gateway ? "success" : "")}>{gateway ? "متصل آزمایشی" : "شروع"}</span><Icon name="chevron" size={16} style={{transform:"rotate(180deg)"}}/></button>
    </div>
  </details><Modal open={!!step} title={step==="enamad" ? "دریافت اینماد" : "اتصال درگاه"} busy={pending} onClose={()=>setStep(null)}>
    <div className="mx-commerce-flow"><div className="mx-client-review-summary"><strong>{venue.name}</strong><span dir="ltr">{venue.siteSlug}</span></div>
      <p>{step==="enamad" ? "در نسخه واقعی، اطلاعات صاحب کسب و کار و مدارک سالن برای بررسی ارسال می شود. اینجا بدون دریافت مدارک، نتیجه بررسی را آزمایش می کنیم." : "درگاه آزمایشی را به سایت وصل کن تا مسیر پرداخت را بررسی کنی. پولی دریافت یا برداشت نمی شود."}</p>
      {step==="gateway" && <div className="mx-choice-row" role="group" aria-label="درگاه های متصل">{(["cash","installment"] as const).map(type=><Choice key={type} selected={gatewayTypes.includes(type)} onClick={()=>setGatewayTypes(gatewayTypes.includes(type)?gatewayTypes.filter(g=>g!==type):[...gatewayTypes,type])}><Icon name="payment" size={18}/>{gatewayLabels[type]}</Choice>)}</div>}
      {step==="gateway" && !enamad && <p role="status" className="mx-client-payment-status">ابتدا تایید آزمایشی اینماد را انجام بده.</p>}
      <div className="mx-form-actions"><button type="button" className="mixin-primary" disabled={pending || (step==="gateway" && !enamad)} onClick={async()=>{if(step && await onSave({type:"demo-commerce",venueId:venue.id,step,...(step==="gateway"?{gatewayTypes}:{})},step==="enamad" ? "اینماد در نمونه تایید شد." : "درگاه آزمایشی متصل شد."))setStep(null);}}><Icon name="check" size={18}/>{pending ? "در حال ثبت..." : step==="enamad" ? "تایید آزمایشی" : "ذخیره درگاه‌ها"}</button><button type="button" className="mx-outline" onClick={()=>setStep(null)}>انصراف</button></div>
    </div>
  </Modal></>;
}
