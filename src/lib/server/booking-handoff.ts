import {beautyVenue,beautyResource,beautyResourceId,nailAppointmentSlots} from "../beauty/appointments.ts";
import {bookingDateAllowed,slotHasStarted} from "../booking/calendar.ts";
import {salonPath} from "../beauty/site.ts";
import {randomBytes,createHash} from 'node:crypto';
import type {Database} from './database.ts';
import type {DemoInventory} from '../booking/demo-inventory.ts';
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
export async function createBookingHandoff(db:Database){
 await db.exec('create table if not exists mixin_booking_handoffs(id text primary key,payload jsonb not null,expires_at timestamptz not null)');
 return {
  async issue(data:DemoInventory,input:any){
   const venue=data.venues.find(v=>v.id===input.venueId && v.published && v.torobStatus==='connected' && v.siteSlug);
   if(input.visitorId!=='demo-athlete' || !venue)throw Error('سالن در دسترس نیست.');
   if(venue.beauty){
     const selection=input.selection,adapted=beautyVenue(venue,data);
     const items=selection?.items??[selection];
     if(!Array.isArray(items)||!items.length||items.length>6)throw Error('حداکثر ۶ نوبت انتخاب کن.');
     const occupied:{date:string;start:number;end:number}[]=[];
     for(const item of items){
       const court=adapted.courts.find(c=>c.id===(item?.specialist&&item?.service?beautyResourceId(item.specialist,item.service):item?.court));
       if(!court||!bookingDateAllowed(item?.date,venue.bookingWindowDays||14)||slotHasStarted(item.date,item?.time))throw Error('نوبت انتخاب شده دیگر آزاد نیست.');
       const slot=nailAppointmentSlots(data,adapted,item.date,court.id,item.nailExtras).slots.find(s=>s.time===item.time&&s.available);
       if(!slot)throw Error('نوبت انتخاب شده دیگر آزاد نیست.');
       const start=Number(slot.time.slice(0,2))*60+Number(slot.time.slice(3)),end=start+slot.duration;
       if(occupied.some(o=>o.date===item.date&&start<o.end&&o.start<end))throw Error('نوبت‌های انتخاب شده با هم تداخل دارند.');
       occupied.push({date:item.date,start,end});
     }
   }
   const query=new URLSearchParams();
   for(const name of ['court','date','time','extras','theme'])if(typeof input.selection?.[name]==='string' && input.selection[name].length<=1500)query.set(name,input.selection[name]);
   if(venue.beauty){const resource=input.selection?.specialist&&input.selection?.service?{staffId:input.selection.specialist,serviceId:input.selection.service}:beautyResource(input.selection?.court||'');query.delete('court');if(resource){query.set('service',resource.serviceId);query.set('specialist',resource.staffId);}}
   if(venue.beauty&&input.selection?.items)query.set('items',JSON.stringify(input.selection.items.map((i:any)=>({specialist:i.specialist,service:i.service,date:i.date,time:i.time,...(i.nailExtras?.length ? {nailExtras:i.nailExtras} : {})}))));
   query.set('source','torob');query.set('review','1');
   const token=randomBytes(32).toString('hex'),path=salonPath(venue)+'?'+query;
   await db.query("insert into mixin_booking_handoffs values($1,$2::jsonb,now()+interval '60 seconds')",[hash(token),JSON.stringify({visitorId:input.visitorId,path})]);
   return token;
  },
  async consume(token:unknown){
   if(typeof token!=='string' || !/^[a-f0-9]{64}$/.test(token))return null;
   const result=await db.query<{payload:{visitorId:string;path:string}}>('delete from mixin_booking_handoffs where id=$1 and expires_at>now() returning payload',[hash(token)]);
   return result.rows[0]?.payload || null;
  }
 };
}
