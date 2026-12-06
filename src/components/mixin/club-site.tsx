"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import ErrorScreen from "../shared/error-screen";
import {connectedGateways,gatewayLabels,type GatewayType} from "../../lib/sport/payment-gateways";
import {salonSiteData} from "../../lib/beauty/site";
import {beautyResource,beautyResourceId} from "../../lib/beauty/appointments";
import {beautyServiceOptions,beautySetup} from "../../lib/beauty/mixin";
import {categories,instagramProfileUrl} from "../../lib/beauty/catalog";
import CategoryIcon from "../beauty/category-icon";
import { serviceAvailable } from "../../lib/sport/mixin-model";
import { publicManagedSlots, type DemoInventory } from "../../lib/sport/demo-inventory";
import { bookingDateAllowed, themeColors, todayTehran } from "../../lib/sport/club-calendar";
import { dateLabel, shiftDate, number, price, sportLabel, type Venue } from "../../lib/sport/catalog";
import { sessionSummary } from "../../lib/sport/session-view";
import { clockLabel, minutesOf } from "../../lib/sport/filters";
import { imageUrl } from "./court-photos";
import BookingSelection from "./booking-selection";
import TimeSlotGrid from "../sport/time-slot-grid";
import DateNavigation from "../sport/date-navigation";
import Icon from "../sport/icon";
import { Choice } from "./controls";
import BookingExtras from "./booking-extras";
import Modal from "./modal";
import ShopperAccount from "./shopper-account";
import {PanelLoading} from "./loading";
import ClubReviews,{RatingSummary} from "./club-reviews";
import {DiscountRibbon,InstallmentBadge} from "../sport/promotions";
import {clubPresentation,installmentAvailable} from "../../lib/sport/club-presentation";
import {offerPrice,offerSubtotal,torobOfferCode} from "../../lib/sport/discounts";
import dynamic from "next/dynamic";
import VisitorLogin, { type Visitor } from "./visitor-login";
import { requestId } from "../../lib/sport/request-id";
const ClubMap=dynamic(()=>import("./location-map"),{ssr:false,loading:()=> <div className="mx-location-map mx-location-loading">در حال آماده شدن نقشه...</div>});

export default function ClubSite({slug,initial}:{slug:string;initial?:{data:DemoInventory;revision:number}}) {
  const [entryTheme,setEntryTheme]=useState<{source:string|null;mode:string|null}>({source:null,mode:null});
  useEffect(()=>{const params=new URLSearchParams(window.location.search);setEntryTheme({source:params.get("source"),mode:params.get("theme")});},[]);
  const [data,setData]=useState<DemoInventory|null>(initial?salonSiteData(initial.data):null), [error,setError]=useState("");
  const [retry,setRetry]=useState(0),[revision,setRevision]=useState(initial?.revision??-1),[errorStatus,setErrorStatus]=useState(503);
  useEffect(()=>{
    let mounted=true;
    const load=async()=>{
      try {
        const response=await fetch("/api/mixin/site?slug="+encodeURIComponent(slug),{cache:"no-store"});
        const result=await response.json();
        if(!response.ok)setErrorStatus(response.status);
        if(!response.ok || !result.data?.venues?.length) throw Error(result.error || "سایت سالن پیدا نشد.");
        if(mounted){setData(salonSiteData(result.data));setRevision(result.revision);setError("");}
      } catch(failure){if(mounted)setError(failure instanceof Error ? failure.message : "ارتباط برقرار نشد.");}
    };
    void load();
    const timer=setInterval(()=>{if(document.visibilityState==="visible")void load();},5000);
    return()=>{mounted=false;clearInterval(timer);};
  },[slug,retry]);
  const reload=()=>{setError("");setRetry(value=>value+1);};
  if(!data&&error)return <ErrorScreen status={errorStatus} mixin onRetry={reload}/>;
  if(!data)return <div className="mx-site mx-client-site mx-client-pending" data-theme={entryTheme.mode==="dark"?"dark":"light"}><PanelLoading shape="cards" label="در حال دریافت اطلاعات سالن" error={error} onRetry={reload}/></div>;
  return <ClubContent entryTheme={entryTheme} data={data} venue={data.venues[0]} error={error} onRetry={reload} revision={revision}/>;
}

function ClubContent({data,venue,error,onRetry,revision,entryTheme}:{entryTheme:{source:string|null;mode:string|null};data:DemoInventory;venue:Venue;error:string;onRetry:()=>void;revision:number}) {
  const today=todayTehran(data.serverNow);
  const [courtId,setCourtId]=useState("");
  const [categoryId,setCategoryId]=useState("");
  const [serviceId,setServiceId]=useState("");
  const beauty=!!venue.beauty,setup=beautySetup(venue.beauty);
  const availableServiceOptions=beautyServiceOptions(setup.audiences || setup.audience).filter(s=>setup.serviceIds.includes(s.id)&&!setup.disabledServiceIds.includes(s.id)&&venue.courts.some(c=>c.active!==false && beautyResource(c.id)?.serviceId===s.id));
  const activeCategory=categoryId||availableServiceOptions.find(s=>s.id===serviceId)?.category||availableServiceOptions[0]?.category;
  const activeService=availableServiceOptions.find(s=>s.id===serviceId&&s.category===activeCategory) || availableServiceOptions.find(s=>s.category===activeCategory);
  const [user,setUser]=useState<Visitor|null>(null),[loginOpen,setLoginOpen]=useState(false),[accountOpen,setAccountOpen]=useState(false);
  const [payStage,setPayStage]=useState<"review"|"success"|"failure">("review"),[payError,setPayError]=useState(""),[payPending,setPayPending]=useState(false),[receipt,setReceipt]=useState("");
  const [voucher,setVoucher]=useState(""),[voucherError,setVoucherError]=useState(""),[voucherPending,setVoucherPending]=useState(false);
  const [appliedDiscount,setAppliedDiscount]=useState<{code:string;amount:number;subtotal:number}|null>(null);
  const voucherAttempt=useRef(0);
  const [paymentSummary,setPaymentSummary]=useState<{total:number;orderNumbers:string[];appointmentCount?:number}|null>(null);

  const [date,setDate]=useState(today), [selected,setSelected]=useState("");
  const [photoIndex,setPhotoIndex]=useState(0), [reviewOpen,setReviewOpen]=useState(false);
  const [quantities,setQuantities]=useState<Record<string,number>>({});
  useEffect(()=>{if(date<today){setDate(today);setSelected("");setReviewOpen(false);}},[date,today]);
  useEffect(()=>{
    const q=new URLSearchParams(window.location.search),id=q.get("specialist")&&q.get("service")?beautyResourceId(q.get("specialist")!,q.get("service")!):q.get("court"),day=q.get("date"),time=q.get("time");
    if(q.get("review")!=="1" || !id || !venue.courts.some(c=>c.id===id && c.active!==false) || !day || !bookingDateAllowed(day,venue.bookingWindowDays || 14) || !time)return;
    if(venue.beauty)setServiceId(beautyResource(id)?.serviceId || "");
    setCourtId(id);setDate(day);setSelected(time);setReviewOpen(true);
    if(venue.beauty&&q.has('items'))try{
      const raw=JSON.parse(q.get('items')!);
      if(Array.isArray(raw)&&raw.length>0&&raw.length<=6){
        const items=raw.map(i=>({courtId:beautyResourceId(i.specialist,i.service),date:i.date,time:i.time}));
        if(items.every(i=>venue.courts.some(c=>c.id===i.courtId&&c.active!==false)&&bookingDateAllowed(i.date,venue.bookingWindowDays||14)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(i.time))){setCart(items);setSelected('');}
      }
    }catch{}
    try{const raw=JSON.parse(q.get("extras") || "{}");if(raw && typeof raw==="object" && !Array.isArray(raw))setQuantities(Object.fromEntries(Object.entries(raw).filter(([,n])=>typeof n==="number" && Number.isSafeInteger(n) && n>=0 && n<=10)) as Record<string,number>);}catch{}
    // Query values carry only a selection. The server rechecks price, identity and capacity at payment.
  },[]);
  const courts=venue.courts.filter(c=>c.active!==false && (!beauty || beautyResource(c.id)?.serviceId===activeService?.id));
  const court=courts.find(c=>c.id===courtId) || courts[0];
  const [cart,setCart]=useState<{courtId:string;date:string;time:string}[]>([]);
  const selectedRows=cart.map(item=>{const resource=venue.courts.find(c=>c.id===item.courtId);return {...item,slot:resource&&publicManagedSlots(data,venue,item.date,resource.sport,resource.id).find(s=>s.time===item.time)};});
  const slots=(court ? publicManagedSlots(data,venue,date,court.sport,court.id) : []).map(s=>{
    const inCart=selectedRows.some(i=>i.date===date&&i.slot&&minutesOf(s.time)<minutesOf(i.time)+i.slot.duration&&minutesOf(i.time)<minutesOf(s.time)+s.duration);
    return inCart?{...s,available:false,inCart:true}:{...s,inCart:false};
  });
  const visibleSlots=beauty?slots.filter(s=>s.available):slots;
  const slot=slots.find(s=>s.time===selected && s.available);
  const services=(venue.services || []).filter(s=>serviceAvailable(s) && (!s.courtIds?.length || (!!court && s.courtIds.includes(court.id))));
  const picked=Object.fromEntries(services.map(s=>[s.id,Math.max(0,Math.min(quantities[s.id] || 0,s.unit==="each" ? Math.min(10,s.capacity ?? 10) : 1))]));
  const extrasTotal=services.reduce((total,s)=>total+s.price*picked[s.id],0);
  const checkoutItems=[...cart,...(court&&slot&&!cart.some(i=>i.courtId===court.id&&i.date===date&&i.time===slot.time)?[{courtId:court.id,date,time:slot.time}]:[])];
  const cartLines=checkoutItems.map(item=>{const resource=venue.courts.find(c=>c.id===item.courtId);const row=resource&&publicManagedSlots(data,venue,item.date,resource.sport,resource.id).find(s=>s.time===item.time);return {...item,name:resource?.name||'',slot:row};});
  const subtotal=beauty?cartLines.reduce((sum,l)=>sum+(l.slot?.price||0),0):(slot?.price || 0)+extrasTotal;
  const autoDiscount=venue.torobOffer ? {code:torobOfferCode,amount:beauty?subtotal-cartLines.reduce((sum,l)=>sum+offerPrice(venue,l.slot?.price||0),0):subtotal-offerSubtotal(venue,slot?.price || 0,services.map(s=>({price:s.price,quantity:picked[s.id]}))),subtotal} : null;
  const discount=appliedDiscount?.code!==torobOfferCode && appliedDiscount?.subtotal===subtotal ? appliedDiscount : autoDiscount;
  const payable=subtotal-(discount?.amount || 0);
  async function applyVoucher(){
    const attempt=++voucherAttempt.current;setVoucherPending(true);setVoucherError("");setAppliedDiscount(null);
    try{const r=await fetch("/api/club-discount",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({venueId:venue.id,code:voucher,subtotal})});const result=await r.json();if(!r.ok)throw Error(result.error);if(attempt===voucherAttempt.current){setAppliedDiscount({...result.discount,subtotal});setVoucher(result.discount.code);}}
    catch(e){if(attempt===voucherAttempt.current)setVoucherError((e as Error).message);}finally{if(attempt===voucherAttempt.current)setVoucherPending(false);}
  }
  const appearance=clubPresentation(venue.appearance,entryTheme.source,entryTheme.mode);
  const palette=entryTheme.source==="torob" ? {light:"#d73948",dark:"#ff8c96",lightText:"#fff",lightHover:"#bd293b",darkHover:"#ffa7ae"} : themeColors.find(c=>c.id===appearance.color) || themeColors[0];
  const photoIds=court?.photos || [];
  const currentPhoto=Math.min(photoIndex,Math.max(0,photoIds.length-1));
  const gateways=connectedGateways(venue),gateway=gateways.length>0;
  const [gatewayChoice,setGatewayChoice]=useState<GatewayType>("cash");
  const gatewayType=gateways.includes(gatewayChoice)?gatewayChoice:gateways[0];
  function review(){voucherAttempt.current++;setVoucherPending(false);setAppliedDiscount(null);setPayStage("review");setPayError("");setVoucher("");setVoucherError("");setReviewOpen(true);}
  async function startPayment(){
    if((!slot&&!cart.length)||payPending)return;
    setPayPending(true);setPayError("");
    try{const id=requestId();const r=await fetch('/api/demo-payment',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({venueId:venue.id,date,courtId:court?.id,time:slot?.time,total:payable,extras:services.filter(s=>picked[s.id]>0).map(s=>({id:s.id,quantity:picked[s.id]})),requestId:id,revision,voucher:discount?.code||'',gatewayType,theme:appearance.mode,source:entryTheme.source==='torob'?'torob':undefined,...(beauty?{items:checkoutItems}: {})})});const d=await r.json();if(!r.ok)throw Error(d.error);window.location.assign('/payment/demo?token='+encodeURIComponent(d.token));}
    catch(e){setPayError((e as Error).message);setPayPending(false);}
  }
  useEffect(()=>{
    const token=new URLSearchParams(window.location.search).get('payment');if(!token)return;
    let active=true;const load=async()=>{try{
      const r=await fetch('/api/demo-payment?token='+encodeURIComponent(token)),d=await r.json();if(!r.ok)throw Error(d.error);if(!active)return;
      const items=d.selection?.items||[];if(d.status!=='success'){
        if(beauty){setCart(items);if(items[0]){setDate(items[0].date);setCourtId(items[0].courtId);setServiceId(beautyResource(items[0].courtId)?.serviceId||'');}}else if(d.selection){setCourtId(d.selection.courtId);setDate(d.selection.date);setSelected(d.selection.time);setQuantities(Object.fromEntries((d.selection.extras||[]).map((e:{id:string;quantity:number})=>[e.id,e.quantity])));}
      }
      setReviewOpen(true);if(d.status==='success'){setReceipt(d.result.orderNumber);setPaymentSummary({total:d.result.total,orderNumbers:d.result.orderNumbers,appointmentCount:d.result.appointmentCount});setPayStage('success');}
      else{setPayError(d.result?.error||'پرداخت تکمیل نشده؛ رزرو را دوباره بررسی کن.');setPayStage('failure');}
    }catch(e){if(active){setReviewOpen(true);setPayError((e as Error).message);setPayStage('failure');}}};void load();return()=>{active=false;};
  },[]);
  function clearPaymentResult(){const q=new URLSearchParams(location.search);q.delete('payment');if(payStage==='success')for(const key of ['review','service','specialist','court','date','time','extras'])q.delete(key);history.replaceState(null,'',location.pathname+(q.size?'?'+q:''));}
  function chooseCourt(id:string){setCourtId(id);setPhotoIndex(0);setSelected("");setQuantities({});setReviewOpen(false);}
  function chooseDate(day:string){if(day!==date){setDate(day);setSelected("");setReviewOpen(false);}}
  return <div className="mx-site mx-club-site mx-client-site" data-theme={appearance.mode} dir="rtl" style={{"--accent":palette[appearance.mode],"--accent-hover":appearance.mode==="dark"?palette.darkHover:palette.lightHover,"--on-accent":appearance.mode==="dark"?"#161c29":palette.lightText} as CSSProperties}>
    <header className="mx-client-header"><div className="mx-client-header-inner">
      <a className="mx-club-brand" href="#club-top"><span className="mx-club-logo">{beauty ? <Icon name="salon" size={24}/> : <Icon name="field" size={24}/>}</span><strong>{venue.name}</strong></a>
      <nav aria-label="منوی سایت سالن"><a href="#grounds">رزرو خدمات</a><a href="#amenities">اطلاعات سالن</a></nav>
      <button type="button" className="mx-outline mx-client-call" onClick={()=>user ? setAccountOpen(true) : setLoginOpen(true)}><Icon name="user" size={18}/>{user ? "حساب کاربری" : "ورود / ثبت نام"}</button>
    </div></header>
    {!venue.published && <p className="mx-client-draft">پیش نمایش سایت؛ هنوز منتشر نشده است.</p>}
    <main id="club-top" className="mx-client-main">
      <section className="mx-client-intro">{venue.torobOffer && <DiscountRibbon percent={venue.torobOffer.percent}/>}<h1>{venue.name}</h1><RatingSummary rating={venue.rating} count={venue.reviews}/><p><Icon name="pin" size={18}/>{venue.district}</p><div className="mx-client-intro-bottom"><div className="mx-client-sports">{beauty ? categories.filter(category=>availableServiceOptions.some(s=>s.category===category.id)).map(category=><span className="mx-badge" key={category.id}><CategoryIcon category={category.id} size={19}/>{category.label}</span>) : venue.sports.map(sport=><span className="mx-badge" key={sport}><Icon name={sport} size={17}/>{sportLabel(sport)}</span>)}</div><div className="beauty-salon-links mx-client-salon-links">{installmentAvailable(venue) && <InstallmentBadge/>}{instagramProfileUrl(venue.instagram || null) && <a className="beauty-instagram-link" href={instagramProfileUrl(venue.instagram || null)!} target="_blank" rel="noopener noreferrer"><Icon name="instagram" size={18}/><span>پیج اینستاگرام</span><Icon name="external" size={15}/></a>}</div></div></section>
      {error && <div className="mx-client-update-error" role="alert"><Icon name="alert" size={20}/><span>به روزرسانی نوبت ها انجام نشد.</span><button type="button" className="mx-outline" onClick={onRetry}>تلاش دوباره</button></div>}
      <div className="mx-client-layout">
        <section className="mx-client-booking" id="grounds">
          <header className="mx-client-section-heading"><h2>رزرو خدمات</h2><span className="mx-badge">{number(beauty ? availableServiceOptions.length : courts.length)} {beauty?"خدمت":"زمین"}</span></header>
          {beauty && !!availableServiceOptions.length && <fieldset className="mx-client-court-choice"><legend>دسته خدمت</legend><div className="mx-choice-row">{categories.filter(c=>availableServiceOptions.some(s=>s.category===c.id)).map(c=><Choice key={c.id} selected={activeCategory===c.id} onClick={()=>{setCategoryId(c.id);setServiceId("");setCourtId("");setSelected("");}}><CategoryIcon category={c.id} size={22}/>{c.label}</Choice>)}</div></fieldset>}
          {beauty && !!availableServiceOptions.length && <fieldset className="mx-client-court-choice"><legend>نوع خدمت</legend><div className="mx-choice-row">{availableServiceOptions.filter(s=>s.category===activeCategory).map(service=><Choice key={service.id} selected={activeService?.id===service.id} onClick={()=>{setServiceId(service.id);setCourtId("");setSelected("");setReviewOpen(false);}}>{service.label}</Choice>)}</div></fieldset>}
          {court ? <>
            <fieldset className="mx-client-court-choice"><legend>{beauty?"انتخاب متخصص":"کدام زمین را انتخاب می کنی؟"}</legend><div className="mx-choice-row">{courts.map(c=><Choice key={c.id} selected={court.id===c.id} onClick={()=>chooseCourt(c.id)}>{beauty ? setup.staff.find(person=>person.id===beautyResource(c.id)?.staffId)?.name : <><Icon name={c.sport} size={18}/>{c.name}</>}</Choice>)}</div></fieldset>
            {!beauty && <><div className="mx-client-gallery" role="group" aria-label={"عکس های "+court.name}>
              {photoIds.length ? <img className="mx-client-cover" src={imageUrl(photoIds[currentPhoto])} alt={court.name+"، عکس "+number(currentPhoto+1)}/> : <div className="mx-client-no-photo"><Icon name="field" size={44}/><span>عکس زمین هنوز اضافه نشده</span></div>}
              {photoIds.length>1 && <><button type="button" className="mx-client-photo-prev" aria-label="عکس قبلی" onClick={()=>setPhotoIndex((currentPhoto+photoIds.length-1)%photoIds.length)}><Icon name="chevron" size={20}/></button><button type="button" className="mx-client-photo-next" aria-label="عکس بعدی" onClick={()=>setPhotoIndex((currentPhoto+1)%photoIds.length)}><Icon name="chevron" size={20} style={{transform:"rotate(180deg)"}}/></button><span className="mx-client-photo-count">{number(currentPhoto+1)} از {number(photoIds.length)}</span></>}
            </div>
            {photoIds.length>1 && <div className="mx-client-thumbnails">{photoIds.map((id,index)=><button type="button" key={id} aria-label={"نمایش عکس "+number(index+1)} aria-pressed={index===currentPhoto} onClick={()=>setPhotoIndex(index)}><img src={imageUrl(id)} alt="" loading="lazy"/></button>)}</div>}
            <div className="mx-client-court-details"><h3>{court.name}</h3><div><span className="mx-badge">{sportLabel(court.sport)}</span><span className="mx-badge">{court.surface}</span><span className="mx-badge">{court.indoor ? "سرپوشیده" : "روباز"}</span></div></div>
            </>}<section className="mx-client-day"><h3>برای چه روزی نوبت می خواهی؟</h3><DateNavigation slotLabel="نوبت" value={date} today={today} maxDate={shiftDate(today,venue.bookingWindowDays || 14)} onChange={chooseDate} summaryForDate={day=>sessionSummary(publicManagedSlots(data,venue,day,court.sport,court.id).map(s=>({...s,price:offerPrice(venue,s.price)})))}/></section>
            <div className="mx-client-times-heading"><h3>انتخاب نوبت {beauty&&slots[0]&&<small>({number(slots[0].duration)} دقیقه)</small>}</h3><span>{number(visibleSlots.length)} زمان قابل انتخاب</span></div>
            {selected && !slot && <p className="mx-client-slot-lost" role="alert">این نوبت دیگر آزاد نیست؛ نوبت دیگری انتخاب کن.</p>}
            {visibleSlots.length ? <>{beauty?<TimeSlotGrid slots={visibleSlots.map(s=>({id:s.time,time:s.time,price:offerPrice(venue,s.price),originalPrice:s.price,available:s.available}))} selected={selected} onSelect={setSelected}/>:<div className="mx-client-slots">{visibleSlots.map(s=><button type="button" key={s.time} disabled={!s.available} aria-pressed={slot?.time===s.time} className={!s.available ? "unavailable" : slot?.time===s.time ? "selected" : ""} onClick={()=>setSelected(s.time)}><strong className="mx-client-slot-clock" dir="rtl"><bdi dir="ltr">{clockLabel(minutesOf(s.time))}</bdi>{!beauty && <><span>تا</span><bdi dir="ltr">{clockLabel(minutesOf(s.time)+s.duration)}</bdi></>}</strong><span className="mx-client-slot-price">{venue.torobOffer && <del>{price(s.price)}</del>}{price(offerPrice(venue,s.price))}</span>{!beauty&&<small>{s.inCart ? "در انتخاب‌های شما" : s.expired ? "زمان گذشته" : s.busy ? "رزرو شده" : s.state==="open" ? "آزاد" : s.state==="closed" ? "بسته" : "رزرو شده"}</small>}</button>)}</div>}</> : <div className="mx-client-empty mx-empty"><Icon name="calendar" size={32}/><h3>برای این روز نوبت آزادی نداریم</h3><p>روز دیگری را از تقویم انتخاب کن.</p></div>}
            {!beauty && <div className="mx-client-inline-extras"><BookingExtras offer={venue} services={services} value={picked} onChange={setQuantities}/></div>}
          </> : <div className="mx-client-empty"><Icon name="field" size={36}/><h3>فعلا خدمتی برای رزرو فعال نیست</h3>{venue.contactPhone && <a href={"tel:"+venue.contactPhone} className="mx-outline"><Icon name="phone" size={18}/>تماس با سالن</a>}</div>}
        </section>
        <aside className="mx-client-about" id="amenities">
          <section className="mx-client-info-card mx-client-map-card"><h2>اطلاعات سالن</h2><ClubMap point={venue.coordinate} readOnly/><p className="mx-client-address"><Icon name="pin" size={18}/>{venue.district}</p>{venue.contactPhone && <a className="mx-client-phone" href={"tel:"+venue.contactPhone}><Icon name="phone" size={18}/><bdi dir="ltr">{venue.contactPhone.replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[+d])}</bdi></a>}</section>
          <section className="mx-client-info-card"><h2>امکانات سالن</h2><div className="mx-client-amenities">{venue.amenities.filter(name=>!venue.services?.some(s=>s.name===name)).map(name=><span className="mx-badge" key={name}><Icon name="check" size={14}/>{name}</span>)}</div></section>
        </aside>
        <div className="mx-client-reviews-block"><ClubReviews venueId={venue.id}/></div>
      </div>
    </main>
    {((slot && court)||(beauty&&cart.length>0)) && !reviewOpen && <div className={"mx-client-booking-bar"+(beauty?" mx-beauty-booking-bar":"")}><div>{beauty?<BookingSelection lines={cartLines.map(l=>({id:l.courtId+'/'+l.date+'/'+l.time,label:l.name,date:l.date,time:l.time,amount:offerPrice(venue,l.slot?.price||0)}))} onRemove={id=>{setCart(cart.filter(i=>i.courtId+'/'+i.date+'/'+i.time!==id));if(court&&slot&&court.id+'/'+date+'/'+slot.time===id)setSelected('');}}/>:<span>{court?.name} - {dateLabel(date)}</span>}<strong>{price(payable)}</strong></div>{beauty&&slot&&<button type="button" className="mx-outline" disabled={cart.length>=5} onClick={()=>{setCart(checkoutItems);setSelected('');document.querySelector('.mx-client-court-choice')?.scrollIntoView({block:'center',behavior:'smooth'});}}><Icon name="plus" size={18}/>خدمت دیگر</button>}<button type="button" className="mixin-primary" disabled={!!error} onClick={review}>ادامه رزرو<Icon name="chevron" size={18} style={{transform:"rotate(180deg)"}}/></button></div>}
    <Modal side back backLabel="بازگشت به جزئیات رزرو" open={reviewOpen} title={payStage==="failure" ? "نتیجه پرداخت" : payStage==="success" ? "رزرو ثبت شد" : "نهایی کردن رزرو"} busy={payPending} onClose={()=>{setReviewOpen(false);clearPaymentResult();if(payStage==="success"){setSelected("");setCart([]);setQuantities({});onRetry();}}} footer={payStage==="review" && ((slot&&court)||(beauty&&cart.length)) ? <div className="mx-client-checkout-actions"><div className="mx-client-payable"><span>مبلغ قابل پرداخت</span><div>{discount && <del>{price(subtotal)}</del>}<strong>{price(payable)}</strong></div></div><button type="button" className="mixin-primary" disabled={!gateway || !!error || voucherPending || payPending || (beauty&&(checkoutItems.length>6||cartLines.some(l=>!l.slot?.available)))} onClick={()=>{if(!user)setLoginOpen(true);else void startPayment();}}>{payPending?"در حال انتقال...":"ثبت و پرداخت"}<Icon name="chevron" size={18} style={{transform:"rotate(180deg)"}}/></button></div> : undefined}>
      {payStage==="success" || payStage==="failure" ? <div className={"mx-payment-result "+(payStage==="success" ? "success" : "failure")} role="status"><span className="mx-payment-result-symbol"><Icon name={payStage==="success" ? "success" : "failure"} size={42}/></span><h3>{payStage==="success" ? "رزرو با موفقیت ثبت شد" : "پرداخت تکمیل نشد"}</h3><p>{payStage==="success" ? "جزئیات رزرو در سفارشات حسابت در دسترس است." : payError || "پرداخت انجام نشد؛ انتخاب های رزروت حفظ شده اند."}</p><div className="mx-client-review-summary">{payStage==="success" && <strong dir="ltr">{receipt}</strong>}{paymentSummary && <><span>{"خدمات رزرو شده"}</span>{(paymentSummary.appointmentCount||0)>1&&<span>{number(paymentSummary.appointmentCount||1)} نوبت ثبت شد</span>}<strong>{price(paymentSummary.total)}</strong></>}</div><div className="mx-payment-result-actions">{payStage==="success" ? <><button type="button" className="mixin-primary" onClick={()=>{setReviewOpen(false);clearPaymentResult();setSelected("");setCart([]);setQuantities({});setAccountOpen(true);onRetry();}}>سفارشات من<Icon name="orders" size={18}/></button><button type="button" className="mx-outline" onClick={()=>{setReviewOpen(false);clearPaymentResult();setSelected("");setCart([]);setQuantities({});onRetry();}}>بازگشت به سالن</button></> : <><button type="button" className="mixin-primary" disabled={payPending || (!slot&&!cart.length)} onClick={()=>{setPayStage("review");setPayError("");onRetry();}}>{payPending ? "در حال بررسی..." : "تلاش دوباره"}<Icon name="payment" size={18}/></button><button type="button" className="mx-outline" onClick={()=>{clearPaymentResult();setPayStage("review");setPayError("");}}>بازگشت به رزرو</button></>}</div></div> : ((slot&&court)||(beauty&&cart.length)) ? <div className="mx-client-review">
        <div className="mx-client-review-summary"><strong>{venue.name}</strong>{beauty?cartLines.map(l=><div className="mx-basket-line" key={l.courtId+l.date+l.time}><span>{l.name}</span><span>{dateLabel(l.date)} - {clockLabel(minutesOf(l.time))}{l.slot&&' تا '+clockLabel(minutesOf(l.time)+l.slot.duration)}</span></div>):<><span>{court?.name}</span><span>{dateLabel(date)}</span><strong>{slot&&clockLabel(minutesOf(slot.time))}</strong></>}</div>
        {payStage==="review" && <>
          <section className="mx-client-checkout-section mx-client-gateway"><h3>انتخاب درگاه</h3>{gateway ? <div className="mx-choice-row">{gateways.map(type=><Choice key={type} selected={gatewayType===type} onClick={()=>{setGatewayChoice(type);}}><Icon name="payment" size={20}/>{gatewayLabels[type]}</Choice>)}</div> : <div className="mx-client-empty mx-client-no-gateway"><Icon name="payment" size={28}/><p>با سالن تماس بگیرید</p>{venue.contactPhone && <a href={"tel:"+venue.contactPhone} dir="ltr">{venue.contactPhone.replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[+d])}</a>}</div>}</section>
          <details className="mx-client-voucher-box"><summary>کد تخفیف دارید؟<Icon name="chevron" size={18}/></summary><div className="mx-client-voucher-content"><div className="mx-client-voucher"><input aria-label="کد تخفیف" placeholder="اینجا وارد کنید" value={voucher} disabled={voucherPending} onChange={e=>{voucherAttempt.current++;setVoucher(e.target.value);setVoucherError("");setAppliedDiscount(null);}}/><button type="button" className="mixin-primary" disabled={!voucher.trim() || voucherPending} onClick={()=>void applyVoucher()}><Icon name="check" size={17}/>{voucherPending ? "بررسی..." : "اعمال"}</button></div>{voucherError && <p role="alert" className="mx-client-field-error">{voucherError}</p>}{discount && <div className="mx-client-discount-success" role="status"><Icon name="check" size={16}/><span>کد تخفیف اعمال شد</span>{discount.code!==torobOfferCode && <button type="button" className="icon-button" aria-label="حذف کد تخفیف" onClick={()=>{setAppliedDiscount(null);setVoucher("");}}><Icon name="close" size={16}/></button>}</div>}</div></details>
          <section className="mx-client-checkout-section"><h3>شرایط رزرو</h3>{venue.cancellationPolicy && <p className="mx-client-policy">{venue.cancellationPolicy}</p>}<p className="mx-client-policy">رزرو پس از پرداخت موفق ثبت می شود. تغییر یا لغو رزرو را از سالن پیگیری کن.</p></section>
        </>}
        <dl className="mx-client-review-total"><div><dt>قیمت خدمت</dt><dd>{price(beauty?subtotal:slot?.price||0)}</dd></div>{services.filter(s=>picked[s.id]>0).map(s=><div key={s.id}><dt>{s.name}{picked[s.id]>1 ? " ("+number(picked[s.id])+" عدد)" : ""}</dt><dd>{price(s.price*picked[s.id])}</dd></div>)}{discount && <div className="mx-client-discount-row"><dt>تخفیف <bdi dir="ltr">({discount.code})</bdi></dt><dd><bdi dir="ltr">− {price(discount.amount)}</bdi></dd></div>}</dl>

        {payStage==="review" && payError && <p role="alert" className="mx-client-field-error">{payError}</p>}
      </div> : <div className="mx-client-empty"><Icon name="calendar" size={36}/><h3>این نوبت دیگر در دسترس نیست</h3><p>برای ادامه، نوبت دیگری انتخاب کن.</p><button type="button" className="mx-outline" onClick={()=>setReviewOpen(false)}>انتخاب نوبت</button></div>}
    </Modal>
    <ShopperAccount open={accountOpen && !!user} venue={venue} onClose={()=>setAccountOpen(false)} onUser={setUser}/>
    <VisitorLogin user={user} onUser={setUser} open={loginOpen} onClose={()=>setLoginOpen(false)}/>
    <footer className="mx-client-footer"><strong>{venue.name}</strong><span>ساخته شده با میکسین</span></footer>
  </div>;
}
