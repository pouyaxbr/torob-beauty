import { reservationExtraOptions, type NailExtraRequest } from "../beauty/nail-extras.ts";
import {minutesOf} from './filters.ts';
import {connectedGateways,gatewayLabels,type GatewayType} from './payment-gateways.ts';
import {instagramProfileUrl} from "../beauty/catalog.ts";
import {beautyResource,beautyVenue,beautyServiceUsed,nailAppointmentSlots} from "../beauty/appointments.ts";
import { beautySetup } from "../beauty/mixin.ts";
import {
  managedSlots,
  putSlot,
  changeSlot,
  scheduleKey,
  type DemoInventory,
  type ManagedSlot,
} from "./demo-inventory.ts";
import { orderTotal, lastOrderSequence, formatOrderNumber } from "./orders.ts";
import { serviceAvailable, serviceCatalog } from "./mixin-model.ts";
import { hasTorobOffer, offerSubtotal, discountQuote, normalizeDiscountCode, torobOfferCode, torobBonusDays, type DiscountCode } from "./discounts.ts";
import { latinDigits, persianDigits } from "../shared/numbers.ts";
import type { Venue } from "./catalog.ts";
import { validCoordinate, suggestRegions } from "./location.ts";
import {
  bookingDateAllowed,
  calendarDates,
  rollingCalendarDates,
  validateWeeklyProgram,
  todayTehran,
  themeColors,
  type WeeklyCalendar,
} from "./calendar.ts";
import {validateBeautySetup,type BeautySetup} from "../beauty/mixin.ts";
export type InventoryAction =
  | {type:"beauty-cart-checkout";venueId:string;items:{courtId:string;date:string;time:string;nailExtras?:NailExtraRequest[]}[];total:number;visitorId:string;customer:NonNullable<ManagedSlot["customer"]>;paymentId:string;gatewayType:GatewayType;voucher?:string}
  | {type:"append-booking-item";venueId:string;groupId:string;target:{date:string;courtId:string;time:string};extras:NailExtraRequest[];received:number|null}
  | {type:"note-booking-order";venueId:string;groupId:string;note:string}
  | {type:"cancel-booking-order";venueId:string;groupId:string}
  | {type:"delete-beauty-service";venueId:string;serviceId:string}
  | {type:"beauty-setup";venueId:string;setup:BeautySetup}
  | {type:"change-torob-offer";venueId:string;percent:number}
  | {type:"activate-torob-offer";venueId:string;percent:number;baseEndsAt?:string}
  | {type:"save-discount";venueId:string;discount:Omit<DiscountCode,"used">}
  | {type:"delete-discount";venueId:string;discountId:string}

  | { type:"demo-checkout"; visitorId?:string; voucher?:string; venueId:string; date:string; courtId:string; time:string; total:number; extras:{id:string;quantity:number}[]; customer:NonNullable<ManagedSlot["customer"]>; paymentId:string; gatewayType?:GatewayType }

  | { type:"demo-commerce"; venueId:string; step:"enamad" | "gateway"; gatewayTypes?:GatewayType[] }
  | { type:"set-court-active"; venueId:string; courtId:string; active:boolean }
  | { type: "delete-court"; venueId: string; courtId: string }
  | { type: "delete-calendar"; venueId: string; calendarId: string }
  | {
      type: "update-order";
      venueId: string;
      date: string;
      courtId: string;
      time: string;
      orderNumber: string;
      internalNote?: string;
      orderStatus?: "reserved" | "cancelled";
      received?: number;
    }
  | {
      type: "edit-reservation";
      venueId: string;
      date: string;
      courtId: string;
      time: string;
      orderNumber?: string;
      target: { date: string; courtId: string; time: string };
      customer: NonNullable<ManagedSlot["customer"]>;
      extras: { id: string; quantity: number }[];
      received: number | null;
    }
  | {
      type: "record-payment";
      venueId: string;
      date: string;
      courtId: string;
      time: string;
      received: number;
    }
  | {
      type: "club-settings";
      beautyAudiences?: BeautySetup["audiences"];
      instagram?:string;
      venueId: string;
      name: string;
      district: string;
      coordinate: [number, number];
      sports: Venue["sports"];
      amenities: string[];
      appearance: NonNullable<Venue["appearance"]>;
      bookingWindowDays: number;
      contactPhone: string;
      cancellationPolicy: string;
    }
  | {
      type: "create-calendar" | "update-calendar";
      venueId: string;
      calendar: WeeklyCalendar;
    }
  | {
      type: "put-slot";
      venueId: string;
      date: string;
      courtId: string;
      slot: ManagedSlot;
      originalTime?: string;
    }
  | {
      type: "set-slot-state";
      venueId: string;
      date: string;
      courtId: string;
      time: string;
      state: ManagedSlot["state"];
      source?: ManagedSlot["source"];
      customer?: ManagedSlot["customer"];
      extras?: { id: string; quantity: number }[];
    }
  | { type: "update-venue"; venue: Venue }
  | {
      type: "add-court";
      photos: string[];
      venueId: string;
      name: string;
      sport: "tennis" | "padel";
      surface: string;
      indoor: boolean;
      id: string;
    }
  | {
      type: "services";
      venueId: string;
      services: import("./mixin-model").BookingService[];
    }
  | {
      type: "site-status";
      venueId: string;
      published?: boolean;
      torobStatus?: "off" | "requested" | "connected";
    };
export type InventorySnapshot = { data: DemoInventory; revision: number };
function validPhotos(p: unknown): p is string[] {
  return (
    Array.isArray(p) &&
    p.length >= 1 &&
    p.length <= 5 &&
    new Set(p).size === p.length &&
    p.every((id) => typeof id === "string" && /^[a-f0-9-]{36}$/.test(id))
  );
}
function text(value: unknown, limit = 160): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= limit
  );
}
export function applyInventoryAction(
  data: DemoInventory,
  action: InventoryAction,
): DemoInventory {
  if (!action || typeof action !== "object")
    throw new Error("درخواست معتبر نیست.");
  if (action.type === "append-booking-item") {
    const venue = data.venues.find(v=>v.id===action.venueId && v.beauty && v.connection==="mixin");
    if (!venue || !action.groupId || typeof action.target?.courtId !== "string" ||
        !beautyResource(action.target.courtId) || !bookingDateAllowed(action.target.date,venue.bookingWindowDays || 14))
      throw Error("نوبت مقصد معتبر نیست.");
    const {date,courtId,time} = action.target;
    const entries = Object.entries(data.schedules).filter(([key])=>key.startsWith(venue.id+"/"))
      .flatMap(([key,rows])=>rows.filter(row=>row.bookingGroup===action.groupId && row.state==="reserved").map(row=>({key,row})))
      .sort((a,b)=>(a.row.orderNumber || "").localeCompare(b.row.orderNumber || ""));
    const parent = entries[0]?.row;
    if (!parent?.customer || entries.length>=6) throw Error("این سفارش برای افزودن نوبت در دسترس نیست.");
    const {slots} = nailAppointmentSlots(data,venue,date,courtId,action.extras);
    const target = slots.find(row=>row.time===time && row.available);
    if (!target || entries.some(({key,row})=>key.split("/")[1]===date &&
        minutesOf(time)<minutesOf(row.time)+row.duration && minutesOf(row.time)<minutesOf(time)+target.duration))
      throw Error("نوبت مقصد آزاد نیست یا با نوبت دیگری در همین سفارش هم‌پوشانی دارد.");
    const reserved = applyInventoryAction(data,{type:"set-slot-state",venueId:venue.id,date,courtId,time,
      state:"reserved",source:"onsite",customer:parent.customer});
    const priced = applyInventoryAction(reserved,{type:"edit-reservation",venueId:venue.id,date,courtId,time,
      target:action.target,customer:parent.customer,extras:action.extras,received:action.received});
    const key = scheduleKey(venue.id,date,courtId);
    return {...priced,schedules:{...priced.schedules,[key]:priced.schedules[key].map(row=>row.time===time?
      {...row,bookingGroup:action.groupId,bookingOrderNumber:parent.bookingOrderNumber||parent.orderNumber,
        visitorId:parent.visitorId,internalNote:parent.internalNote}:row)}};
  }
  if(action.type==='note-booking-order'){
    if(typeof action.note!=='string'||action.note.length>3000||!action.groupId)throw Error('یادداشت معتبر نیست.');
    if(!Object.entries(data.schedules).some(([k,rows])=>k.startsWith(action.venueId+'/')&&rows.some(s=>s.bookingGroup===action.groupId))&&!data.archivedOrders?.some(o=>o.venueId===action.venueId&&o.bookingGroup===action.groupId))throw Error('سفارش پیدا نشد.');
    return {...data,archivedOrders:data.archivedOrders?.map(o=>o.venueId===action.venueId&&o.bookingGroup===action.groupId?{...o,internalNote:action.note.trim()}:o),schedules:Object.fromEntries(Object.entries(data.schedules).map(([key,rows])=>[key,key.startsWith(action.venueId+'/')?rows.map(s=>s.bookingGroup===action.groupId?{...s,internalNote:action.note.trim()}:s):rows]))};
  }
  if(action.type==='cancel-booking-order'){
    if(typeof action.groupId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(action.groupId))throw Error('شناسه سفارش معتبر نیست.');
    const venue=data.venues.find(v=>v.id===action.venueId);if(!venue)throw Error('سالن پیدا نشد.');
    const entries=Object.entries(data.schedules).filter(([key])=>key.startsWith(venue.id+'/')).flatMap(([key,slots])=>slots.filter(s=>s.bookingGroup===action.groupId&&s.state==='reserved').map(slot=>({key,slot})));
    if(!entries.length)throw Error('سفارش پیدا نشد.');
    if(entries.some(({slot})=>(slot.payment?.received||0)>0))throw Error('پیش از لغو سفارش، بازگشت وجه باید تعیین تکلیف شود.');
    let next=data;for(const {key,slot}of entries){const [,date,courtId]=key.split('/');next=applyInventoryAction(next,{type:'set-slot-state',venueId:venue.id,date,courtId,time:slot.time,state:'open'});}return next;
  }
  if(action.type==="delete-beauty-service") {
    const venue=data.venues.find(v=>v.id===action.venueId && v.connection==="mixin");
    if(!venue)throw Error("سالن پیدا نشد.");
    const setup=beautySetup(venue.beauty);
    if(!setup.serviceIds.includes(action.serviceId))throw Error("خدمت پیدا نشد.");
    if(setup.calendars.some(c=>c.serviceIds.includes(action.serviceId)))throw Error("اول این خدمت را از تقویم جدا کن. برای توقف نوبت دهی می توانی آن را غیرفعال کنی.");
    if(beautyServiceUsed(data,venue.id,action.serviceId))throw Error("این خدمت سابقه سفارش دارد؛ به جای حذف آن را غیرفعال کن.");
    return applyInventoryAction(data,{type:"beauty-setup",venueId:venue.id,setup:{...setup,serviceIds:setup.serviceIds.filter(id=>id!==action.serviceId),disabledServiceIds:setup.disabledServiceIds.filter(id=>id!==action.serviceId),offerings:setup.offerings?.filter(o=>o.serviceId!==action.serviceId),nailExtras:setup.nailExtras?.filter(o=>o.serviceId!==action.serviceId)}});
  }
  if(action.type==="beauty-setup") {
    const venue=data.venues.find(v=>v.id===action.venueId&&v.connection==="mixin");
    if(!venue)throw Error("مجموعه پیدا نشد.");
    const setup=validateBeautySetup(action.setup);
    for(const id of beautySetup(venue.beauty).serviceIds)if(!setup.serviceIds.includes(id)&&beautyServiceUsed(data,venue.id,id))throw Error("خدمت دارای سابقه سفارش را غیرفعال کن؛ حذف آن ممکن نیست.");
    for(const person of beautySetup(venue.beauty).staff)if(!setup.staff.some(s=>s.id===person.id) && (Object.entries(data.schedules).some(([key,slots])=>key.split("/")[0]===venue.id&&beautyResource(key.split("/")[2] || "")?.staffId===person.id&&slots.some(s=>s.state==="reserved")) || data.archivedOrders?.some(o=>o.venueId===venue.id&&beautyResource(o.courtId)?.staffId===person.id)))throw Error("متخصص دارای سابقه سفارش را غیرفعال کن؛ حذف او ممکن نیست.");
    return {...data,venues:data.venues.map(v=>v.id===venue.id?{...v,beauty:setup}:v)};
  }
  if(action.type==="activate-torob-offer" || action.type==="change-torob-offer") {
    const venue=data.venues.find(v=>v.id===action.venueId && v.connection==="mixin");
    if(!venue || !venue.published || venue.torobStatus!=="connected")throw Error("ابتدا سایت را منتشر و به ترب بیوتی متصل کن.");
    if(action.type==="activate-torob-offer" && hasTorobOffer(venue))throw Error("این طرح فعال است.");
    if(action.type==="change-torob-offer" && !hasTorobOffer(venue))throw Error("ابتدا طرح تخفیف را فعال کن.");
    const bonusDays=torobBonusDays(action.percent),activatedAt=venue.torobOffer?.activatedAt || new Date().toISOString(),anchor=venue.torobOffer ? Date.parse(venue.torobOffer.bonusEndsAt)-venue.torobOffer.bonusDays*86400000 : Math.max(Date.parse(action.type==="activate-torob-offer" ? action.baseEndsAt || "" : "") || 0,Date.now()),bonusEndsAt=new Date(anchor+bonusDays*86400000).toISOString();
    const discount:DiscountCode={id:"discount-"+venue.id,code:torobOfferCode,type:"percent",value:action.percent,minimum:0,limit:null,expiresOn:null,active:true,used:venue.discounts?.find(d=>d.managedBy==="torob")?.used || 0,managedBy:"torob"};
    return {...data,venues:data.venues.map(v=>v.id===venue.id ? {...v,torobOffer:{percent:action.percent,bonusDays,activatedAt,bonusEndsAt,active:true},discounts:[...(v.discounts || []).filter(d=>d.managedBy!=="torob" && d.code!==torobOfferCode),discount]} : v)};
  }
  if(action.type==="save-discount" || action.type==="delete-discount") {
    const venue=data.venues.find(v=>v.id===action.venueId && v.connection==="mixin");
    if(!venue)throw Error("باشگاه پیدا نشد.");
    let discounts=[...(venue.discounts || [])];
    if(action.type==="delete-discount") {
      if(!discounts.some(d=>d.id===action.discountId))throw Error("کد تخفیف پیدا نشد.");
      if(discounts.find(d=>d.id===action.discountId)?.managedBy==="torob")throw Error("کد طرح ترب بیوتی قابل حذف نیست.");
      discounts=discounts.filter(d=>d.id!==action.discountId);
    } else {
      const d=action.discount,existing=discounts.find(c=>c.id===d?.id);
      if(existing?.managedBy==="torob")throw Error("کد طرح ترب بیوتی قابل تغییر نیست.");
      const code=typeof d?.code==="string" ? normalizeDiscountCode(d.code) : "";
      if(code===torobOfferCode)throw Error("این کد مخصوص طرح ترب بیوتی است.");
      if(!d || !/^discount-[a-f0-9-]{36}$/.test(d.id) || !/^[A-Z0-9_-]{3,24}$/.test(code) || !["percent","fixed"].includes(d.type) || !Number.isSafeInteger(d.value) || d.value<1 || d.value>(d.type==="percent"?100:100000000) || !Number.isSafeInteger(d.minimum) || d.minimum<0 || d.minimum>100000000 || (d.limit!==null && (!Number.isSafeInteger(d.limit) || d.limit<Math.max(1,existing?.used || 0) || d.limit>1000000)) || typeof d.active!=="boolean" || (d.expiresOn!==null && (!/^\d{4}-\d{2}-\d{2}$/.test(d.expiresOn) || Number.isNaN(Date.parse(d.expiresOn)) || new Date(d.expiresOn+"T12:00:00Z").toISOString().slice(0,10)!==d.expiresOn)) || discounts.some(c=>c.id!==d.id && c.code===code) || (!existing && discounts.length>=100)) throw Error("اطلاعات کد تخفیف را بررسی کن؛ کد نباید تکراری باشد.");
      discounts=[...discounts.filter(c=>c.id!==d.id),{id:d.id,code,type:d.type,value:d.value,minimum:d.minimum,limit:d.limit,expiresOn:d.expiresOn,active:d.active,used:existing?.used || 0}];
    }
    return {...data,venues:data.venues.map(v=>v.id===venue.id ? {...v,discounts} : v)};
  }
  if(action.type==="beauty-cart-checkout"){
    const venue=data.venues.find(v=>v.id===action.venueId&&v.beauty&&v.published);
    if(!venue||!connectedGateways(venue).includes(action.gatewayType)||!Array.isArray(action.items)||action.items.some(i=>!i||typeof i.courtId!=="string"||typeof i.date!=="string"||typeof i.time!=="string")||!action.items.length||action.items.length>6||!/^[a-f0-9-]{36}$/.test(action.paymentId))throw Error("اطلاعات رزرو معتبر نیست.");
    let next = data;
    const lines: { key: string; time: string; price: number; discountedPrice: number }[] = [];
    for (const item of action.items) {
      if (!beautyResource(item.courtId) || !bookingDateAllowed(item.date, venue.bookingWindowDays || 14)) throw Error("نوبت معتبر نیست.");
      const { extras, slots } = nailAppointmentSlots(next, venue, item.date, item.courtId, item.nailExtras);
      const slot = slots.find(row => row.time === item.time);
      if (!slot) throw Error("نوبت انتخاب‌شده دیگر آزاد نیست؛ نوبت دیگری انتخاب کن.");
      if (lines.some(line => {
        if (line.key.split("/")[1] !== item.date) return false;
        const previous = next.schedules[line.key].find(row => row.time === line.time)!;
        return minutesOf(slot.time) < minutesOf(previous.time) + previous.duration &&
          minutesOf(previous.time) < minutesOf(slot.time) + slot.duration;
      })) throw Error("نوبت‌های انتخاب‌شده هم‌زمان هستند؛ زمان بعدی را پس از پایان خدمت قبلی انتخاب کن.");
      if (!slot.available) throw Error("نوبت انتخاب‌شده دیگر آزاد نیست.");
      next = applyInventoryAction(next, { type:"set-slot-state", venueId:venue.id, date:item.date, courtId:item.courtId, time:item.time, state:"reserved", source:"phone", customer:action.customer });
      const key = scheduleKey(venue.id, item.date, item.courtId);
      const booked = next.schedules[key].find(row => row.time === item.time)!;
      const snapshot = { ...booked, duration: slot.duration, extras: extras.length ? extras : undefined };
      next = { ...next, schedules: { ...next.schedules, [key]: next.schedules[key].map(row => row === booked ? snapshot : row) } };
      lines.push({ key, time:item.time, price:orderTotal(snapshot), discountedPrice:offerSubtotal(venue, booked.price, extras) });
    }
    const subtotal = lines.reduce((sum, line) => sum + line.price, 0);
    const discount = discountQuote(venue.discounts, action.voucher || (hasTorobOffer(venue) ? torobOfferCode : ""), subtotal, todayTehran());
    if (discount?.code === torobOfferCode) discount.amount = subtotal - lines.reduce((sum, line) => sum + line.discountedPrice, 0);
    if(subtotal-(discount?.amount||0)!==action.total)throw Error("مبلغ رزرو تغییر کرده؛ انتخاب‌ها را دوباره بررسی کن.");
    const bookingOrderNumber=next.schedules[lines[0].key].find(s=>s.time===lines[0].time)!.orderNumber;
    let remaining=discount?.amount||0;const now=new Date().toISOString();
    for(const [i,line]of lines.entries()){
      const amount=i===lines.length-1?remaining:Math.floor((discount?.amount||0)*line.price/subtotal);remaining-=amount;
      next={...next,schedules:{...next.schedules,[line.key]:next.schedules[line.key].map(s=>s.time!==line.time?s:{...s,source:'online',visitorId:action.visitorId,bookingGroup:action.paymentId,bookingOrderNumber,discount:discount?{...discount,amount}:undefined,payment:{received:line.price-amount,updatedAt:now,gateway:{provider:gatewayLabels[action.gatewayType],transactionId:action.paymentId,reference:bookingOrderNumber,paidAt:now}}})}};
    }
    return {...next,venues:next.venues.map(v=>v.id===venue.id&&discount?{...v,discounts:v.discounts?.map(c=>c.id===discount.id?{...c,used:c.used+1}:c)}:v)};
  }
  if(action.type==="demo-checkout") {
    const venue=data.venues.find(v=>v.id===action.venueId);
    if(!venue?.published || !venue.commerceReadiness?.demo || !venue.commerceReadiness?.gatewayVerified || !venue.commerceReadiness?.enamadVerified) throw Error("درگاه آزمایشی باشگاه فعال نیست.");
    const gatewayType=action.gatewayType || "cash";
    if(!connectedGateways(venue).includes(gatewayType))throw Error("درگاه انتخاب شده متصل نیست؛ دوباره انتخاب کن.");
    if(!bookingDateAllowed(action.date,venue.bookingWindowDays || 14))throw Error("این روز خارج از بازه رزرو است.");
    if(!/^[a-f0-9-]{36}$/.test(action.paymentId))throw Error("شناسه پرداخت معتبر نیست.");
    const next=applyInventoryAction(data,{type:"set-slot-state",venueId:action.venueId,date:action.date,courtId:action.courtId,time:action.time,state:"reserved",source:"phone",customer:action.customer,extras:action.extras});
    const key=scheduleKey(action.venueId,action.date,action.courtId);
    const booked=next.schedules[key]?.find(s=>s.time===action.time);
    const discount=booked ? discountQuote(venue.discounts,action.voucher || (hasTorobOffer(venue) ? torobOfferCode : ""),orderTotal(booked),todayTehran()) : null;
    if(booked && discount?.code===torobOfferCode)discount.amount=orderTotal(booked)-offerSubtotal(venue,booked.price,booked.extras || []);
    if(!booked || !Number.isSafeInteger(action.total) || orderTotal(booked)-(discount?.amount || 0)!==action.total)throw Error("مبلغ رزرو تغییر کرده؛ جزئیات را دوباره بررسی کن.");
    return {...next,venues:next.venues.map(v=>v.id===venue.id && discount ? {...v,discounts:v.discounts?.map(c=>c.id===discount.id ? {...c,used:c.used+1} : c)} : v),schedules:{...next.schedules,[key]:next.schedules[key].map(s=>s.time===action.time ? {...s,visitorId:action.visitorId,discount:discount || undefined,source:"online",payment:{received:action.total,updatedAt:new Date().toISOString(),gateway:{provider:gatewayLabels[gatewayType],transactionId:action.paymentId,reference:s.orderNumber,paidAt:new Date().toISOString()}}} : s)}};
  }
  if (action.type === "demo-commerce") {
    const venue=data.venues.find(v=>v.id===action.venueId && v.connection==="mixin");
    if(!venue || !["enamad","gateway"].includes(action.step)) throw Error("درخواست معتبر نیست.");
    if(action.step==="gateway" && !venue.commerceReadiness?.enamadVerified) throw Error("ابتدا تایید آزمایشی اینماد را انجام بده.");
    const gatewayTypes=action.step==="gateway" ? action.gatewayTypes ?? ["cash"] : connectedGateways(venue);
    if(!Array.isArray(gatewayTypes) || gatewayTypes.length>2 || gatewayTypes.some(g=>g!=="cash" && g!=="installment") || new Set(gatewayTypes).size!==gatewayTypes.length)throw Error("نوع درگاه معتبر نیست.");
    const commerceReadiness={enamadVerified:true,gatewayVerified:gatewayTypes.length>0,gatewayTypes:gatewayTypes as GatewayType[],demo:true};
    return {...data,venues:data.venues.map(v=>v.id===venue.id ? {...v,commerceReadiness} : v)};
  }
  if (action.type === "club-settings") {
    const current = data.venues.find(
      (v) => v.id === action.venueId && v.connection === "mixin",
    );
    if (
      !current ||
      !text(action.name) ||
      !text(action.district, 180) ||
      !validCoordinate(action.coordinate) ||
      !Array.isArray(action.sports) ||
      (!current.beauty && !action.sports.length) ||
      action.sports.length > 2 ||
      action.sports.some((s) => !["tennis", "padel"].includes(s)) ||
      current.courts.some((c) => !action.sports.includes(c.sport)) ||
      !Array.isArray(action.amenities) ||
      action.amenities.length > 30 ||
      action.amenities.some((a) => !text(a, 60)) ||
      !action.appearance ||
      !["light", "dark"].includes(action.appearance.mode) ||
      !themeColors.some((c) => c.id === action.appearance.color) ||
      ![7, 14, 30, 60, 90].includes(action.bookingWindowDays) ||
      typeof action.contactPhone !== "string" ||
      (action.contactPhone &&
        !/^\+?[0-9 ()-]{7,20}$/.test(action.contactPhone)) ||
      typeof action.cancellationPolicy !== "string" ||
      action.cancellationPolicy.length > 1000
    )
      throw Error(
        "اطلاعات مجموعه را بررسی کن؛ ورزش زمین های ثبت شده قابل حذف نیست.",
      );
    let instagram=current.instagram;
    if(action.instagram!==undefined){
      if(typeof action.instagram!=="string" || action.instagram.length>200)throw Error("نشانی پیج اینستاگرام معتبر نیست.");
      const raw=action.instagram.trim();const url=/^https?:/.test(raw)?raw:/^(www\.)?instagram\.com\//.test(raw)?"https://"+raw:"https://www.instagram.com/"+raw.replace(/^@/,"")+"/";instagram=raw ? instagramProfileUrl(url) || undefined : undefined;
      if(raw&&!instagram)throw Error("نام کاربری یا لینک معتبر پیج اینستاگرام را وارد کن.");
    }
    const regions = suggestRegions(action.coordinate);
    const next: Venue = {
      ...current,
      services: current.services?.map((s) => ({
        ...s,
        enabled: s.enabled && action.amenities.includes(s.name),
      })),
      name: action.name.trim(),
      district: action.district.trim(),
      coordinate: action.coordinate,
      sports: [...new Set(action.sports)],
      regions,
      region: regions[0],
      amenities: [...new Set(action.amenities)],
      appearance: action.appearance,
      bookingWindowDays: action.bookingWindowDays,
      contactPhone: action.contactPhone,
      instagram,
      cancellationPolicy: action.cancellationPolicy.trim(),
      ...(action.beautyAudiences ? {beauty:validateBeautySetup({...beautySetup(current.beauty),audience:action.beautyAudiences[0],audiences:action.beautyAudiences})} : {}),
      settingsCompletedAt: new Date().toISOString(),
    };
    return {
      ...data,
      venues: data.venues.map((v) => (v.id === current.id ? next : v)),
    };
  }
  if (action.type === "set-court-active") {
    const venue = data.venues.find(v=>v.id===action.venueId && v.connection==="mixin");
    if (!venue || !venue.courts.some(c=>c.id===action.courtId) || typeof action.active!=="boolean") throw Error("زمین یا وضعیت آن معتبر نیست.");
    return {...data,venues:data.venues.map(v=>v.id===venue.id ? {...v,courts:v.courts.map(c=>c.id===action.courtId?{...c,active:action.active}:c)}:v)};
  }
  if (action.type === "delete-court") {
    const venue = data.venues.find(v => v.id === action.venueId && v.connection === "mixin");
    if (!venue || !venue.courts.some(c => c.id === action.courtId)) throw Error("زمین پیدا نشد؛ فهرست را تازه کن.");
    const related = Object.entries(data.schedules).filter(([key]) => { const [id,,court] = key.split("/"); return id === venue.id && court === action.courtId; });
    if (related.some(([,slots]) => slots.some(s => s.state === "reserved" || s.orderNumber || s.customer)) || data.archivedOrders?.some(o => o.venueId === venue.id && o.courtId === action.courtId))
      throw Error("این زمین سفارش ثبت شده دارد و برای حفظ سوابق قابل حذف نیست.");
    const courts = venue.courts.filter(c => c.id !== action.courtId);
    const next: Venue = {
      ...venue, courts,
      calendars: venue.calendars?.map(c => ({...c, courtIds:c.courtIds.filter(id => id !== action.courtId)})).filter(c => c.courtIds.length),
      services: venue.services?.map(s => ({...s, ...(s.courtIds?.length ? {courtIds:s.courtIds.filter(id=>id!==action.courtId),enabled:s.enabled && s.courtIds.some(id=>id!==action.courtId)} : {})})),
      ...(courts.length ? {} : {published:false,torobStatus:"off",...(venue.torobOffer?{torobOffer:{...venue.torobOffer,active:false}}:{}),discounts:venue.discounts?.map(d=>d.managedBy==="torob"?{...d,active:false}:d)}),
    };
    return {...data, venues:data.venues.map(v=>v.id===venue.id?next:v), schedules:Object.fromEntries(Object.entries(data.schedules).filter(([key])=>{const [id,,court]=key.split("/"); return id!==venue.id || court!==action.courtId;}))};
  }
  if (action.type === "delete-calendar") {
    const venue = data.venues.find(
        (v) => v.id === action.venueId && v.connection === "mixin",
      ),
      calendar = venue?.calendars?.find((c) => c.id === action.calendarId);
    if (!venue || !calendar) throw Error("تقویم پیدا نشد؛ فهرست را تازه کن.");
    const today = todayTehran(),
      minute = (time: string) =>
        Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
    const schedules = { ...data.schedules };
    for (const [key, slots] of Object.entries(data.schedules)) {
      const [id, date, courtId] = key.split("/");
      if (
        id !== venue.id ||
        date < today ||
        !calendar.courtIds.includes(courtId)
      )
        continue;
      const day = new Date(date + "T12:00:00Z").getUTCDay();
      schedules[key] = slots.filter(
        (slot) =>
          slot.state !== "open" ||
          slot.override ||
          !(
            slot.calendarId === calendar.id ||
            (!slot.calendarId &&
              calendar.rows.some(
                (row) =>
                  row.days.includes(day) &&
                  row.start === slot.time &&
                  minute(row.end) - minute(row.start) === slot.duration &&
                  (row.dayPrices?.[String(day)] ?? row.price) === slot.price,
              ))
          ),
      );
    }
    return {
      ...data,
      schedules,
      venues: data.venues.map((v) =>
        v.id === venue.id
          ? {
              ...v,
              calendars: v.calendars?.filter((c) => c.id !== calendar.id),
            }
          : v,
      ),
    };
  }
  if (action.type === "create-calendar" || action.type === "update-calendar") {
    const venue = data.venues.find(
      (v) => v.id === action.venueId && v.connection === "mixin",
    );
    const c = action.calendar;
    const updating = action.type === "update-calendar";
    const previous = venue?.calendars?.find((x) => x.id === c?.id);
    if (
      !venue ||
      !c ||
      !/^calendar-[a-z0-9-]{8,50}$/.test(c.id) ||
      !text(c.name, 80) ||
      (updating
        ? !previous
        : (venue.calendars?.length || 0) >= 50 || !!previous) ||
      !Array.isArray(c.courtIds) ||
      !c.courtIds.length ||
      new Set(c.courtIds).size !== c.courtIds.length ||
      c.courtIds.some((id) => !venue.courts.some((x) => x.id === id)) ||
      !Array.isArray(c.rows) ||
      !c.rows.length ||
      c.rows.length > 40 ||
      c.rows.some(
        (r) =>
          !r ||
          !Array.isArray(r.days) ||
          !r.days.length ||
          new Set(r.days).size !== r.days.length ||
          r.days.some((d) => !Number.isInteger(d) || d < 0 || d > 6) ||
          (r.dayPrices !== undefined &&
            (!r.dayPrices ||
              typeof r.dayPrices !== "object" ||
              Object.entries(r.dayPrices).some(
                ([d, p]) =>
                  !r.days.includes(Number(d)) ||
                  !Number.isSafeInteger(p) ||
                  p <= 0,
              ))) ||
          !/^([01]\d|2[0-3]):[0-5]\d$/.test(r.start) ||
          (!/^([01]\d|2[0-3]):[0-5]\d$/.test(r.end) && r.end !== "24:00") ||
          r.end <= r.start ||
          r.days.some(
            (d) =>
              !Number.isSafeInteger(r.dayPrices?.[String(d)] ?? r.price) ||
              (r.dayPrices?.[String(d)] ?? r.price) <= 0,
          ),
      )
    )
      throw Error("نام، زمین ها و برنامه هفتگی تقویم را کامل کن.");
    if (c.rolling !== undefined && typeof c.rolling !== "boolean")
      throw Error("نوع تقویم معتبر نیست.");
    validateWeeklyProgram(c.rows);
    const dates = c.rolling
      ? rollingCalendarDates(venue.bookingWindowDays || 14)
      : calendarDates(c.from, c.to);
    const schedules = { ...data.schedules };
    const today = todayTehran();
    const minute = (s: string) =>
      Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
    if (updating && previous) {
      const previousDates = previous.rolling
        ? [
            ...new Set([
              ...rollingCalendarDates(venue.bookingWindowDays || 14),
              ...Object.keys(data.schedules)
                .filter((k) => k.startsWith(venue.id + "/"))
                .map((k) => k.split("/")[1]),
            ]),
          ]
        : calendarDates(previous.from, previous.to);
      for (const date of previousDates) {
        if (date < today) continue;
        const day = new Date(date + "T12:00:00Z").getUTCDay();
        for (const courtId of previous.courtIds) {
          const court = venue.courts.find((c) => c.id === courtId);
          if (!court) continue;
          const key = scheduleKey(venue.id, date, courtId);
          const old = managedSlots(data, venue, date, court.sport, courtId);
          schedules[key] = old.filter((slot) => {
            const generated =
              slot.calendarId === previous.id ||
              (!slot.calendarId &&
                previous.rows.some(
                  (r) =>
                    r.days.includes(day) &&
                    r.start === slot.time &&
                    minute(r.end) - minute(r.start) === slot.duration &&
                    (r.dayPrices?.[String(day)] ?? r.price) === slot.price,
                ));
            return !generated || slot.state !== "open" || slot.override;
          });
        }
      }
    }
    let count = 0;
    for (const date of dates) {
      if (updating && date < today) continue;
      const day = new Date(date + "T12:00:00Z").getUTCDay();
      for (const courtId of c.courtIds) {
        const court = venue.courts.find((x) => x.id === courtId)!;
        const key = scheduleKey(venue.id, date, courtId);
        let slots = managedSlots(
          { ...data, schedules },
          {
            ...venue,
            calendars: venue.calendars?.filter(
              (calendar) => calendar.id !== c.id,
            ),
          },
          date,
          court.sport,
          courtId,
        );
        for (const row of c.rows.filter((r) => r.days.includes(day))) {
          const minutes = (s: string) =>
            Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
          // Reserved, closed and manually edited slots stay authoritative.
          if (
            updating &&
            slots.some(
              (s) =>
                (s.state !== "open" || s.override) &&
                minutes(row.start) < minutes(s.time) + s.duration &&
                minutes(s.time) < minutes(row.end),
            )
          )
            continue;
          try {
            slots = putSlot(slots, {
              courtId,
              courtName: court.name,
              time: row.start,
              duration: minutes(row.end) - minutes(row.start),
              price: row.dayPrices?.[String(day)] ?? row.price,
              state: "open",
              available: true,
              calendarId: c.id,
            });
          } catch (e) {
            throw Error(persianDigits(`بازه ساعت ${row.start} تا ${row.end} در ${court.name} با برنامه این روز تداخل دارد. ${(e as Error).message}`));
          }
          if (++count > (c.rolling ? 20000 : 3000))
            throw Error(
              "تعداد سانس ها زیاد است؛ بازه یا تعداد زمین ها را کمتر کن.",
            );
        }
        if (!c.rolling && c.rows.some((r) => r.days.includes(day)))
          schedules[key] = slots;
      }
    }
    if (!count && !updating)
      throw Error("در این بازه، روزی مطابق برنامه هفتگی انتخاب نشده است.");
    return {
      ...data,
      schedules,
      venues: data.venues.map((v) =>
        v.id === venue.id
          ? {
              ...v,
              calendars: [
                ...(v.calendars || []).filter((x) => x.id !== c.id),
                {
                  ...c,
                  name: c.name.trim(),
                  ...(c.rolling
                    ? { from: dates[0], to: dates[dates.length - 1] }
                    : {}),
                },
              ],
            }
          : v,
      ),
    };
  }
  if (
    action.type === "add-court" ||
    action.type === "services" ||
    action.type === "site-status"
  ) {
    const venue = data.venues.find(
      (v) => v.id === action.venueId && v.connection === "mixin",
    );
    if (!venue) throw new Error("باشگاه پیدا نشد.");
    let next = { ...venue };
    if (action.type === "add-court") {
      if (
        !validPhotos(action.photos) ||
        !text(action.name, 60) ||
        !["tennis", "padel"].includes(action.sport) ||
        !["خاک رس", "هاردکورت", "چمن مصنوعی"].includes(action.surface) ||
        typeof action.indoor !== "boolean" ||
        !/^court-[a-z0-9-]{8,50}$/.test(action.id) ||
        venue.courts.some((c) => c.id === action.id)
      )
        throw new Error("مشخصات زمین معتبر نیست.");
      next.courts = [
        ...venue.courts,
        {
          id: action.id,
          name: action.name.trim(),
          sport: action.sport,
          surface: action.surface,
          indoor: action.indoor,
          priceAdjustment: 0,
          photos: action.photos,
        },
      ];
      next.sports = [
        ...new Set([...venue.sports, ...next.courts.map((c) => c.sport)]),
      ];
    } else if (action.type === "services") {
      if (
        !Array.isArray(action.services) ||
        action.services.length > 20 ||
        new Set(action.services.map((s) => s.id)).size !==
          action.services.length ||
        new Set(action.services.map((s) => s.name.trim())).size !==
          action.services.length ||
        action.services.some(
          (s) =>
            !text(s.id, 60) ||
            !text(s.name, 80) ||
            !serviceCatalog.some(
              (c) => c.name === s.name && c.unit === s.unit,
            ) ||
            (s.enabled &&
              !!venue.siteSlug &&
              !venue.amenities.includes(s.name)) ||
            (s.capacity !== undefined && (!Number.isSafeInteger(s.capacity) || s.capacity < 0 || s.capacity > 10000)) ||
            !Number.isSafeInteger(s.price) ||
            s.price < 0 ||
            !["each", "session"].includes(s.unit) ||
            typeof s.enabled !== "boolean" ||
            (s.courtIds !== undefined &&
              (!Array.isArray(s.courtIds) ||
                s.courtIds.length > venue.courts.length ||
                s.courtIds.some(
                  (id) => !venue.courts.some((c) => c.id === id),
                ))),
        )
      )
        throw new Error("خدمات معتبر نیستند.");
      next.services = action.services.map((s) => ({
        id: s.id,
        name: s.name.trim(),
        price: s.price,
        ...(s.name !== "توپ جمع کن" && s.capacity !== undefined ? { capacity: s.capacity } : {}),
        unit: s.unit,
        enabled: s.enabled,
        ...(s.courtIds ? { courtIds: [...new Set(s.courtIds)] } : {}),
      }));
      next.extras = next.services.filter(serviceAvailable).map((s) => s.name);
      next.rental = next.extras.includes("اجاره راکت");
    } else {
      if (action.published !== undefined) {
        if (typeof action.published !== "boolean")
          throw new Error("وضعیت معتبر نیست.");
        next.published = action.published;
      }
      if (action.torobStatus !== undefined) {
        if (!["off", "requested", "connected"].includes(action.torobStatus))
          throw new Error("وضعیت اتصال معتبر نیست.");
        if (
          action.torobStatus !== "off" &&
          (!next.published || (next.beauty ? !next.beauty.calendars.some(c=>c.staffIds.some(id=>next.beauty!.staff.some(p=>p.id===id&&p.active))&&(next.beauty!.scheduleMode?next.beauty!.offerings?.some(o=>c.staffIds.includes(o.staffId)&&!next.beauty!.disabledServiceIds.includes(o.serviceId)):c.serviceIds.some(id=>!next.beauty!.disabledServiceIds.includes(id)))) : !next.courts.length))
        )
          throw new Error(next.beauty ? "ابتدا سایت و یک تقویم فعال را آماده کن." : "ابتدا سایت و دست کم یک زمین را آماده کن.");
        if (
          action.torobStatus === "connected" &&
          venue.torobStatus !== "requested"
        )
          throw new Error("ابتدا درخواست اتصال را ثبت کن.");
        if (action.torobStatus === "connected" && !venue.connectionTrialGrantedAt)
          next.connectionTrialGrantedAt = new Date().toISOString();
        next.torobStatus = action.torobStatus;
      }
      if (!next.published) next.torobStatus = "off";
      if(next.torobStatus!=="connected"){
        if(next.torobOffer)next.torobOffer={...next.torobOffer,active:false};
        next.discounts=next.discounts?.map(d=>d.managedBy==="torob"?{...d,active:false}:d);
      }
    }
    return {
      ...data,
      venues: data.venues.map((v) => (v.id === next.id ? next : v)),
    };
  }
  if (action.type === "update-venue") {
    const next = action.venue;
    const current = data.venues.find(
      (v) => v.id === next?.id && v.connection === "mixin",
    );
    if (
      !current ||
      !text(next.name) ||
      !text(next.district) ||
      !Array.isArray(next.amenities) ||
      next.amenities.length > 30 ||
      next.amenities.some((v) => !text(v, 60)) ||
      !Array.isArray(next.courts) ||
      next.courts.length !== current.courts.length
    )
      throw new Error("اطلاعات باشگاه معتبر نیست.");
    const courts = current.courts.map((c) => {
      const n = next.courts.find((item) => item.id === c.id);
      if (
        !n ||
        !text(n.name, 60) ||
        !["خاک رس", "هاردکورت", "چمن مصنوعی"].includes(n.surface) ||
        (n.photos !== undefined && !validPhotos(n.photos)) ||
        typeof n.indoor !== "boolean"
      )
        throw new Error("مشخصات زمین معتبر نیست.");
      return {
        ...c,
        name: n.name.trim(),
        photos: n.photos ?? c.photos,
        surface: n.surface,
        indoor: n.indoor,
      };
    });
    // Identity, connection type, ratings and coordinates cannot be changed by this form.
    const venue = {
      ...current,
      name: next.name.trim(),
      district: next.district.trim(),
      amenities: [...new Set(next.amenities.map((v) => v.trim()))],
      courts,
    };
    return {
      ...data,
      venues: data.venues.map((v) => (v.id === venue.id ? venue : v)),
    };
  }
  if (
    action.type !== "put-slot" &&
    action.type !== "set-slot-state" &&
    action.type !== "record-payment" &&
    action.type !== "edit-reservation" &&
    action.type !== "update-order"
  )
    throw new Error("نوع درخواست معتبر نیست.");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(action.date) ||
    new Date(action.date + "T12:00:00Z").toISOString().slice(0, 10) !==
      action.date
  )
    throw new Error("تاریخ معتبر نیست.");
  const originalVenue = data.venues.find(v=>v.id===action.venueId&&v.connection==="mixin");
  const venue = originalVenue && beautyResource(action.courtId) ? beautyVenue(originalVenue,data) : originalVenue;
  const court = venue?.courts.find((c) => c.id === action.courtId);
  if (!venue || !court) throw new Error("زمین پیدا نشد.");
  if (court.active === false && action.type === "set-slot-state" && action.state === "reserved") throw Error("این زمین غیرفعال است و رزرو تازه نمی پذیرد.");
  const slots = managedSlots(data, venue, action.date, court.sport, court.id);
  if(beautyResource(court.id) && action.type==="put-slot")throw Error("قیمت و ساعت نوبت را در تقویم تغییر بده.");
  if(beautyResource(court.id) && action.type==="set-slot-state" && slots.find(s=>s.time===action.time)?.busy)throw Error("متخصص در این ساعت برای خدمت دیگری رزرو دارد.");
  if (action.type === "update-order") {
    const archived = data.archivedOrders?.find(
      (o) => o.venueId === venue.id && o.orderNumber === action.orderNumber,
    );
    const current =
      archived ??
      slots.find(
        (s) =>
          s.time === action.time &&
          s.orderNumber === action.orderNumber &&
          s.state === "reserved",
      );
    if (!current || current.fixture || !action.orderNumber)
      throw Error("سفارش پیدا نشد؛ فهرست را تازه کن.");
    if (
      action.internalNote !== undefined &&
      (typeof action.internalNote !== "string" ||
        action.internalNote.length > 3000)
    )
      throw Error("یادداشت باید حداکثر ۳۰۰۰ کاراکتر باشد.");
    if (
      action.orderStatus &&
      !["reserved", "cancelled"].includes(action.orderStatus)
    )
      throw Error("وضعیت سفارش معتبر نیست.");
    if (
      archived &&
      (action.received !== undefined ||
        (action.orderStatus && action.orderStatus !== "cancelled"))
    )
      throw Error("سفارش لغوشده فقط امکان ثبت یادداشت دارد.");
    if (action.orderStatus === "cancelled" && !archived) {
      if (action.received !== undefined)
        throw Error("پرداخت و لغو را جداگانه ثبت کن.");
      return applyInventoryAction(data, {
        type: "set-slot-state",
        venueId: venue.id,
        date: action.date,
        courtId: court.id,
        time: action.time,
        state: "open",
      });
    }
    let updated = { ...current };
    if (action.internalNote !== undefined)
      updated.internalNote = action.internalNote.trim();
    if (action.orderStatus) updated.orderStatus = action.orderStatus;
    if (action.received !== undefined) {
      if (
        !["phone", "onsite"].includes(current.source ?? "") ||
        !Number.isSafeInteger(action.received) ||
        action.received < 0 ||
        action.received > orderTotal(current)
      )
        throw Error(
          "وضعیت پرداخت فقط برای رزرو دستی و با مبلغ معتبر قابل تغییر است.",
        );
      updated.payment = {
        ...current.payment,
        received: action.received,
        updatedAt: new Date().toISOString(),
      };
    }
    return archived
      ? {
          ...data,
          archivedOrders: data.archivedOrders!.map((o) =>
            o === archived ? { ...o, ...updated } : o,
          ),
        }
      : {
          ...data,
          schedules: {
            ...data.schedules,
            [scheduleKey(venue.id, action.date, court.id)]: slots.map((s) =>
              s === current ? updated : s,
            ),
          },
        };
  }
  if (action.type === "edit-reservation") {
    const original = slots.find((s) => s.time === action.time);
    if (!original || original.state !== "reserved" || original.fixture ||
        (action.orderNumber && action.orderNumber !== original.orderNumber))
      throw Error("رزرو قابل ویرایش نیست؛ فهرست را تازه کن.");
    const p = action.customer;
    if (
      !p ||
      !text(p.firstName, 50) ||
      !text(p.lastName, 70) ||
      !/^09[0-9]{9}$/.test(latinDigits(p.phone || ""))
    )
      throw Error("نام، نام خانوادگی و شماره موبایل را کامل کن.");
    const t = action.target;
    if (
      !t ||
      !/^\d{4}-\d{2}-\d{2}$/.test(t.date) ||
      !Number.isFinite(Date.parse(t.date + "T12:00:00Z")) ||
      new Date(t.date + "T12:00:00Z").toISOString().slice(0, 10) !== t.date
    )
      throw Error("تاریخ مقصد معتبر نیست.");
    const targetCourt = venue.courts.find((c) => c.id === t.courtId);
    if (!targetCourt) throw Error("زمین مقصد پیدا نشد.");
    const originalResource = beautyResource(court.id);
    const targetResource = beautyResource(targetCourt.id);
    if (originalResource && !targetResource) throw Error("نوبت مقصد معتبر نیست.");
    const targetKey = scheduleKey(venue.id, t.date, t.courtId),
      originalKey = scheduleKey(venue.id, action.date, court.id);
    const same = targetKey === originalKey && t.time === action.time;
    if (!same && targetCourt.active === false) throw Error("زمین مقصد غیرفعال است.");
    const targetData=beautyResource(court.id) && !same ? {...data,schedules:{...data.schedules,[originalKey]:(data.schedules[originalKey] || []).filter(s=>s.time!==action.time)}} : data;
    const targetSlots = managedSlots(
      targetData,
      venue,
      t.date,
      targetCourt.sport,
      targetCourt.id,
    );
    const target = targetSlots.find((s) => s.time === t.time);
    if (!target || (!same && (target.state !== "open" || target.fixture || (originalResource && !target.available))))
      throw Error("سانس انتخاب شده دیگر آزاد نیست.");
    if (originalResource && !same && original.bookingGroup &&
        Object.entries(data.schedules).some(([key, rows]) =>
          key.startsWith(`${venue.id}/${t.date}/`) && rows.some(row =>
            !(key === originalKey && row.time === original.time) &&
            row.state === "reserved" && row.bookingGroup === original.bookingGroup &&
            minutesOf(t.time) < minutesOf(row.time) + row.duration &&
            minutesOf(row.time) < minutesOf(t.time) + target.duration,
          ),
        )) throw Error("این نوبت با نوبت دیگری در همین سفارش هم‌پوشانی دارد.");
    const beautyOptions = targetResource ? reservationExtraOptions(
      venue.beauty?.nailExtras,
      targetResource.serviceId,
      originalResource?.serviceId === targetResource.serviceId ? original.extras ?? [] : [],
    ) : null;
    const requested = action.extras;
    if (
      !Array.isArray(requested) ||
      requested.length > (beautyOptions?.length ?? 3) ||
      new Set(requested.map((x) => x?.id)).size !== requested.length
    )
      throw Error("خدمات انتخاب شده معتبر نیست.");
    const extras = requested.map((item) => {
      if (beautyOptions) {
        const option = beautyOptions.find(candidate => candidate.id === item?.id);
        if (!option || !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > option.capacity)
          throw Error("افزودنی یا تعداد آن برای این خدمت معتبر نیست.");
        return {id: option.id, name: option.name, price: option.price, unit: option.unit, quantity: item.quantity};
      }
      const service = venue.services?.find(
        (s) =>
          s.id === item?.id &&
          serviceAvailable(s) &&
          (!s.courtIds?.length || s.courtIds.includes(targetCourt.id)),
      );
      const previous = original.extras?.find((s) => s.id === item?.id);
      if (
        !service &&
        !(same && previous && item.quantity === previous.quantity)
      )
        throw Error("این خدمت برای زمین انتخاب شده فعال نیست.");
      const definition = previous ?? service!;
      if (service?.unit === "each" && service.capacity !== undefined && item.quantity > service.capacity && !(same && previous?.quantity === item.quantity)) throw Error("تعداد انتخاب شده بیشتر از موجودی است.");
      if (
        !Number.isSafeInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > (definition.unit === "each" ? 10 : 1)
      )
        throw Error("تعداد خدمت معتبر نیست.");
      return {
        id: definition.id,
        name: definition.name,
        unit: definition.unit,
        price: definition.price,
        quantity: item.quantity,
      };
    });
    const updated: ManagedSlot = {
      ...target,
      state: "reserved",
      available: false,
      source: original.source,
      orderNumber: original.orderNumber,
      createdAt: original.createdAt,
      internalNote: original.internalNote,
      orderStatus: original.orderStatus,
      visitorId: original.visitorId,
      bookingGroup:original.bookingGroup,
      bookingOrderNumber:original.bookingOrderNumber,
      discount: original.discount,
      payment: original.payment,
      extras,
      customer: {
        firstName: p.firstName.trim(),
        lastName: p.lastName.trim(),
        phone: latinDigits(p.phone),
      },
    };
    if (originalResource && original.source === "online" && original.payment) {
      const gatewayReceived = original.payment.gatewayReceived ?? original.payment.received;
      const received = action.received;
      if (orderTotal(updated) < gatewayReceived)
        throw Error("مبلغ جدید کمتر از پرداخت درگاه است؛ ابتدا بازگشت وجه را هماهنگ کن.");
      if (received === null || !Number.isSafeInteger(received) || received < gatewayReceived || received > orderTotal(updated))
        throw Error("دریافتی باید بین مبلغ پرداخت درگاه و مبلغ نهایی نوبت باشد.");
      if (received !== original.payment.received)
        updated.payment = { ...original.payment, gatewayReceived, received, updatedAt: new Date().toISOString() };
    } else if (original.source === "online") {
      if (
        action.received !== (original.payment?.received ?? null) ||
        orderTotal(updated) !== orderTotal(original)
      )
        throw Error(
          "تغییر مبلغ رزرو اینترنتی به تسویه با درگاه نیاز دارد و در این نمونه فعال نیست.",
        );
    } else {
      const received = action.received;
      if (received === null && (original.payment?.received ?? 0) > 0)
        throw Error("دریافتی ثبت شده را نمی توان نامشخص کرد.");
      if (
        received !== null &&
        (!Number.isSafeInteger(received) ||
          received < 0 ||
          received > orderTotal(updated))
      )
        throw Error("مبلغ دریافتی باید بین صفر و مبلغ رزرو جدید باشد.");
      updated.payment =
        received === null
          ? undefined
          : { received, updatedAt: new Date().toISOString() };
    }
    const {
      orderNumber,
      createdAt,
      customer,
      payment,
      bookingGroup: oldGroup,
      bookingOrderNumber: oldGroupNumber,
      extras: oldExtras,
      discount: oldDiscount,
      source,
      ...capacity
    } = original;
    const released: ManagedSlot = {
      ...capacity,
      state: "open",
      available: true,
    };
    const changes = { ...data.schedules };
    changes[originalKey] = slots.map((s) =>
      s.time === action.time ? (same ? updated : released) : s,
    );
    if (!same)
      changes[targetKey] = (
        targetKey === originalKey ? changes[originalKey] : targetSlots
      ).map((s) => (s.time === t.time ? updated : s));
    return { ...data,archivedOrders:data.archivedOrders?.map(o=>original.bookingGroup&&o.venueId===venue.id&&o.bookingGroup===original.bookingGroup?{...o,customer:updated.customer}:o), schedules: Object.fromEntries(Object.entries(changes).map(([key,rows])=>[key,rows.filter(s=>!s.busy).map(s=>original.bookingGroup&&key.startsWith(venue.id+'/')&&s.state==='reserved'&&s.bookingGroup===original.bookingGroup?{...s,customer:updated.customer}:s)])) };
  }
  if (action.type === "record-payment") {
    const slot = slots.find((s) => s.time === action.time);
    if (
      !slot ||
      slot.state !== "reserved" ||
      slot.fixture ||
      !["phone", "onsite"].includes(slot.source ?? "")
    )
      throw Error("ثبت دستی پرداخت فقط برای رزرو تلفنی یا حضوری فعال است.");
    if (
      !Number.isSafeInteger(action.received) ||
      action.received < 0 ||
      action.received > orderTotal(slot)
    )
      throw Error("مبلغ دریافتی باید بین صفر و مبلغ رزرو باشد.");
    return {
      ...data,
      schedules: {
        ...data.schedules,
        [scheduleKey(venue.id, action.date, court.id)]: slots.map((s) =>
          s.time === action.time
            ? {
                ...s,
                payment: {
                  received: action.received,
                  updatedAt: new Date().toISOString(),
                },
              }
            : s,
        ),
      },
    };
  }
  let archivedOrders = data.archivedOrders;
  let next: ManagedSlot[];
  let orderSequence = data.orderSequence;
  if (action.type === "put-slot") {
    if (!action.slot || typeof action.slot !== "object")
      throw new Error("سانس معتبر نیست.");
    const original = slots.find((s) => s.time === action.originalTime);
    if (original && action.slot.price !== original.price)
      throw new Error("قیمت سانس را از برنامه هفتگی تغییر بده.");
    next = putSlot(
      slots,
      {
        time: action.slot.time,
        duration: action.slot.duration,
        price: action.slot.price,
        courtId: court.id,
        courtName: court.name,
        calendarId: original?.calendarId,
        override: !!action.originalTime,
        state: original?.state ?? "open",
        available: !original || original.state === "open",
      },
      action.originalTime,
    );
  } else {
    if (
      !["open", "closed", "reserved"].includes(action.state) ||
      (action.state === "reserved" &&
        !["phone", "onsite"].includes(action.source ?? ""))
    )
      throw new Error("وضعیت رزرو معتبر نیست.");
    if (slots.find((s) => s.time === action.time)?.state === action.state)
      throw new Error("وضعیت این سانس قبلا تغییر کرده است.");
    if (
      action.state === "open" &&
      (slots.find((s) => s.time === action.time)?.payment?.received ?? 0) > 0
    )
      throw Error(
        "پیش از لغو، بازگشت وجه را با مشتری هماهنگ کن و مبلغ دریافتی را اصلاح کن.",
      );
    const originalOrder = slots.find((s) => s.time === action.time);
    if (
      action.state === "open" &&
      originalOrder?.state === "reserved" &&
      !originalOrder.fixture
    ) {
      archivedOrders = [
        ...(data.archivedOrders ?? []),
        {
          ...originalOrder,
          venueId: venue.id,
          date: action.date,
          courtId: court.id,
          orderStatus: "cancelled",
        },
      ];
    }
    next = changeSlot(slots, action.time, action.state, action.source);
    if (action.state === "reserved") {
      const requested = action.extras ?? [];
      if (
        !Array.isArray(requested) ||
        requested.length > 3 ||
        new Set(requested.map((x) => x?.id)).size !== requested.length
      )
        throw Error("خدمات انتخاب شده معتبر نیست.");
      const extras = requested.map((item) => {
        const service = venue.services?.find(
          (s) =>
            s.id === item?.id &&
            serviceAvailable(s) &&
            (!s.courtIds?.length || s.courtIds.includes(court.id)),
        );
        if (
          !service ||
          !Number.isSafeInteger(item.quantity) ||
          item.quantity < 1 ||
          item.quantity > (service.unit === "each" ? Math.min(10,service.capacity ?? 10) : 1)
        )
          throw Error("خدمت یا تعداد انتخاب شده در دسترس نیست.");
        return {
          id: service.id,
          name: service.name,
          price: service.price,
          quantity: item.quantity,
          unit: service.unit,
        };
      });
      orderSequence = lastOrderSequence(data) + 1;
      const orderNumber = formatOrderNumber(orderSequence);
      next = next.map((s) =>
        s.time === action.time
          ? {
              ...s,
              orderNumber,
              visitorId: undefined,
              bookingGroup:undefined,
              bookingOrderNumber:undefined,
              discount: undefined,
              payment: undefined,
              createdAt: new Date().toISOString(),
              internalNote: undefined,
              orderStatus: "reserved",
              extras,
            }
          : s,
      );
    }
    if (action.state === "reserved" && venue.siteSlug) {
      const p = action.customer;
      if (
        !p ||
        !text(p.firstName, 50) ||
        !text(p.lastName, 70) ||
        !/^09[0-9]{9}$/.test(latinDigits(p.phone || ""))
      )
        throw Error("نام، نام خانوادگی و شماره موبایل رزروکننده را کامل کن.");
      next = next.map((s) =>
        s.time === action.time
          ? {
              ...s,
              customer: {
                firstName: p.firstName.trim(),
                lastName: p.lastName.trim(),
                phone: latinDigits(p.phone),
              },
            }
          : s,
      );
    } else if (action.state === "open")
      next = next.map((s) =>
        s.time === action.time
          ? {
              ...s,
              internalNote: undefined,
              orderStatus: undefined,
              orderNumber: undefined,
              customer: undefined,
              visitorId: undefined,
              bookingGroup:undefined,
              bookingOrderNumber:undefined,
              discount: undefined,
              payment: undefined,
              createdAt: undefined,
              extras: undefined,
            }
          : s,
      );
  }
  return {
    ...data,
    ...(orderSequence !== undefined ? { orderSequence } : {}),
    ...(archivedOrders ? { archivedOrders } : {}),
    schedules: {
      ...data.schedules,
      [scheduleKey(venue.id, action.date, court.id)]: next.filter(s=>!s.busy),
    },
  };
}
