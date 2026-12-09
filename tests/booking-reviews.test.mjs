import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {createSalonReviews,reviewEligible} from '../src/lib/server/salon-reviews.ts';
import {initialInventory,scheduleKey} from '../src/lib/booking/demo-inventory.ts';
const venue={...initialInventory.venues.find(v=>v.connection==='mixin'),published:true};
const courtId=venue.courts[0].id,key=scheduleKey(venue.id,'2026-12-01',courtId);
const order={time:'20:00',duration:60,price:1000,state:'reserved',available:false,courtId,orderNumber:'MX00000001',visitorId:'demo-athlete',customer:{firstName:'نام',lastName:'خصوصی',phone:'09000000000'},payment:{received:1000}};
const data={...initialInventory,venues:[venue],schedules:{[key]:[order]}};
const now=Date.parse('2026-12-01T21:00:00+03:30');
test('reviews require owned paid uncancelled booking after its end and discrete stars',async()=>{
 const db=new PGlite();try{const r=await createSalonReviews(db),input={orderNumber:order.orderNumber,stars:4,comment:'خوب بود'};
 await assert.rejects(r.submit(data,venue.id,'other',input,now));
 await assert.rejects(r.submit(data,venue.id,'demo-athlete',input,now-1));
 for(const stars of [0,6,1.5,'5'])await assert.rejects(r.submit(data,venue.id,'demo-athlete',{...input,stars},now));
 await assert.rejects(r.submit({...data,schedules:{[key]:[{...order,payment:{received:500}}]}},venue.id,'demo-athlete',input,now));
 await assert.rejects(r.submit({...data,schedules:{},archivedOrders:[{...order,venueId:venue.id,date:'2026-12-01',orderStatus:'cancelled'}]},venue.id,'demo-athlete',input,now));
 assert.equal(reviewEligible({...order,date:'2026-12-01',total:1000,extras:[],orderStatus:'reserved',paymentStatus:'paid'},now),true);
 await r.submit(data,venue.id,'demo-athlete',input,now);assert.equal((await r.list(venue.id)).length,1);
 }finally{await db.close();}
});
test('review edits are unique per booking, public details omit identity and replies are venue scoped',async()=>{
 const db=new PGlite();try{const r=await createSalonReviews(db),input={orderNumber:order.orderNumber,stars:2,comment:'نیاز به بهبود'};
 const saved=await r.submit(data,venue.id,'demo-athlete',input,now);
 await assert.rejects(r.moderate('other',{id:saved.id,action:'reply',text:'پاسخ'}));
 await r.moderate(venue.id,{id:saved.id,action:'reply',text:'پیگیری می کنیم'});
 await r.moderate(venue.id,{id:saved.id,action:'report'});
 await r.submit(data,venue.id,'demo-athlete',{...input,stars:3,comment:'ویرایش نظر'},now+1000);
 assert.deepEqual(await r.publicList(venue.id),[]);
 const hidden=await r.enrich({data,revision:1});assert.equal(hidden.data.venues[0].rating,0);assert.equal(hidden.data.venues[0].reviews,0);
 await assert.rejects(r.moderate('other',{id:saved.id,action:'restore'}));
 const ownerRows=await r.ownerList(venue.id);assert.equal(ownerRows[0].reported,true);assert.equal(ownerRows[0].visitorId,undefined);assert.equal(ownerRows[0].orderNumber,undefined);
 await r.moderate(venue.id,{id:saved.id,action:'restore'});
 const pub=await r.publicList(venue.id);assert.equal(pub.length,1);assert.equal(pub[0].reply,'پیگیری می کنیم');assert.equal(pub[0].visitorId,undefined);assert.equal(pub[0].orderNumber,undefined);assert.equal(pub[0].name,'نام');assert.equal(pub[0].reported,undefined);
 assert.equal((await r.list(venue.id))[0].reported,false);assert.equal((await r.mine(venue.id,'other')).length,0);
 const enriched=await r.enrich({data,revision:1});assert.equal(enriched.data.venues[0].rating,3);assert.equal(enriched.data.venues[0].reviews,1);
 assert.equal(data.venues[0].rating,venue.rating);
 }finally{await db.close();}
});
