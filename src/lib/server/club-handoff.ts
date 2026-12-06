import {beautyVenue} from "../beauty/appointments.ts";
import {publicManagedSlots} from "../sport/demo-inventory.ts";
import {bookingDateAllowed,slotHasStarted} from "../sport/club-calendar.ts";
import {salonPath} from "../beauty/site.ts";
import {randomBytes,createHash} from 'node:crypto';
import type {Database} from './database.ts';
import type {DemoInventory} from '../sport/demo-inventory.ts';
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
export async function createClubHandoff(db:Database){
 await db.exec('create table if not exists mixin_booking_handoffs(id text primary key,payload jsonb not null,expires_at timestamptz not null)');
 return {
  async issue(data:DemoInventory,input:any){
   const venue=data.venues.find(v=>v.id===input.venueId && v.published && v.torobStatus==='connected' && v.siteSlug);
   if(input.visitorId!=='demo-athlete' || !venue)throw Error('سالن در دسترس نیست.');
   if(venue.beauty){
     const selection=input.selection,adapted=beautyVenue(venue,data),court=adapted.courts.find(c=>c.id===selection?.court);
     if(!court || !bookingDateAllowed(selection?.date,venue.bookingWindowDays || 14) || slotHasStarted(selection.date,selection?.time) || !publicManagedSlots(data,adapted,selection.date,court.sport,court.id).some(s=>s.time===selection.time&&s.available))throw Error('نوبت انتخاب شده دیگر آزاد نیست.');
   }
   const query=new URLSearchParams();
   for(const name of ['court','date','time','extras','theme'])if(typeof input.selection?.[name]==='string' && input.selection[name].length<=1500)query.set(name,input.selection[name]);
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
