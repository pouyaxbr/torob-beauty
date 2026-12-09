import {bookingOrders} from "../beauty/booking-orders.ts";
import type {Order} from "../booking/orders.ts";
import type {Database} from "./database.ts";
import type {DemoInventory} from "../booking/demo-inventory.ts";
import {venueOrders,orderTotal,paymentStatus} from "../booking/orders.ts";
import {latinDigits} from "../shared/numbers.ts";
import {demoVisitor} from "./visitor-session.ts";
function receipt(o:Order){return {courtId:o.courtId,orderNumber:o.orderNumber,date:o.date,time:o.time,duration:o.duration,basePrice:o.price,customerName:o.customer?[o.customer.firstName,o.customer.lastName].join(' '):undefined,phone:o.customer?.phone,paidAt:o.payment?.gateway?.paidAt,gateway:o.payment?.gateway?.provider,courtName:o.courtName,orderStatus:o.orderStatus||'reserved',total:orderTotal(o),paymentStatus:paymentStatus(o),createdAt:o.createdAt,extras:o.extras||[],discount:o.discount,reference:o.bookingOrderNumber||o.payment?.gateway?.reference};}
export function shopperOrders(data:DemoInventory,venueId:string,visitorId:string){
 const own=venueOrders(data,venueId).filter(o=>o.visitorId===visitorId||(!o.visitorId&&visitorId===demoVisitor.id&&o.customer?.phone===demoVisitor.phone)).map(o=>({...o,courtName:o.courtName||data.venues.find(v=>v.id===venueId)?.courts.find(c=>c.id===o.courtId)?.name}));
 return bookingOrders(own).sort((a,b)=>(b.createdAt||b.date).localeCompare(a.createdAt||a.date)).map(group=>({...receipt(group),...(group.items.length>1?{items:group.items.map(receipt)}:{})}));
}

export async function createShopperAccounts(db:Database){
 await db.exec("create table if not exists mixin_shopper_profiles(id text primary key,profile jsonb not null)");
 async function profile(id:string){const row=(await db.query<{profile:typeof demoVisitor}>("select profile from mixin_shopper_profiles where id=$1",[id])).rows[0];return row?.profile || {...demoVisitor,id};}
 async function update(id:string,input:any){
  const firstName=String(input.firstName || "").trim(),lastName=String(input.lastName || "").trim(),phone=latinDigits(String(input.phone || "")).trim();
  if(firstName.length<2 || firstName.length>50 || lastName.length<2 || lastName.length>70 || !/^09[0-9]{9}$/.test(phone))throw Error("نام، نام خانوادگی و شماره موبایل را درست وارد کن.");
  const next={id,firstName,lastName,name:firstName+" "+lastName,phone};
  await db.query("insert into mixin_shopper_profiles values($1,$2::jsonb) on conflict(id) do update set profile=excluded.profile",[id,JSON.stringify(next)]);return next;
 }
 return {profile,update};
}
