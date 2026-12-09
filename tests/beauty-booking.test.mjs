import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {initialInventory,managedSlots} from '../src/lib/booking/demo-inventory.ts';
import {applyInventoryAction} from '../src/lib/booking/inventory-actions.ts';
import {todayTehran,rollingCalendarDates} from '../src/lib/booking/calendar.ts';
import {beautyPanelData,beautyResourceId,beautySlots,beautyVenue} from '../src/lib/beauty/appointments.ts';
import {venueOrders} from '../src/lib/booking/orders.ts';
import {createInventoryStore} from '../src/lib/server/inventory-store.ts';
function fixture(){
 const source=initialInventory.venues.find(v=>v.connection==='mixin'),dates=rollingCalendarDates(30),staffId='staff-'+randomUUID();
 const setup={audience:'women',staff:[{id:staffId,name:'نگار احمدی',active:true}],serviceIds:['haircut','color','blowdry'],disabledServiceIds:[],calendars:[{id:'calendar-'+randomUUID(),name:'برنامه نگار',staffIds:[staffId],serviceIds:['haircut','color'],rolling:true,from:dates[0],to:dates.at(-1),rows:[{start:'10:00',end:'11:00',price:450000,days:[0,1,2,3,4,5,6]},{start:'11:00',end:'12:00',price:500000,days:[0,1,2,3,4,5,6]}]}]};
 const data=applyInventoryAction(initialInventory,{type:'beauty-setup',venueId:source.id,setup});
 const venue=data.venues.find(v=>v.id===source.id),date=dates[1],courtId=beautyResourceId(staffId,'haircut'),colorId=beautyResourceId(staffId,'color');
 const action={type:'set-slot-state',venueId:venue.id,date,courtId,time:'10:00',state:'reserved',source:'phone',customer:{firstName:'کاربر',lastName:'تستی',phone:'09120000000'}};
 return {data,venue,setup,date,courtId,colorId,action};
}
test('service deletion is explicit and calendar-linked services stay protected',()=>{
 const f=fixture();assert.throws(()=>applyInventoryAction(f.data,{type:'delete-beauty-service',venueId:f.venue.id,serviceId:'haircut'}));
 const next=applyInventoryAction(f.data,{type:'delete-beauty-service',venueId:f.venue.id,serviceId:'blowdry'});
 assert.ok(!next.venues.find(v=>v.id===f.venue.id).beauty.serviceIds.includes('blowdry'));
 assert.deepEqual(next.schedules,f.data.schedules);assert.deepEqual(next.venues.find(v=>v.id===f.venue.id).courts,f.venue.courts);
});
test('one specialist cannot be booked for overlapping services; cancellation releases the other service',()=>{
 const f=fixture(),booked=applyInventoryAction(f.data,f.action),resource=beautyVenue(f.venue,booked);
 const rows=managedSlots(booked,resource,f.date,'tennis',f.colorId);
 assert.equal(rows.find(s=>s.time==='10:00').busy,true);assert.equal(rows.find(s=>s.time==='11:00').state,'open');
 assert.throws(()=>applyInventoryAction(booked,{...f.action,courtId:f.colorId}));
 assert.throws(()=>applyInventoryAction(booked,{...f.action,courtId:f.colorId,state:'open'}));
 const cancelled=applyInventoryAction(booked,{...f.action,state:'open'});
 assert.equal(beautySlots(cancelled,f.venue,f.date,f.colorId).find(s=>s.time==='10:00').state,'open');
 assert.equal(venueOrders(beautyPanelData(cancelled),f.venue.id)[0].orderStatus,'cancelled');
 assert.match(venueOrders(beautyPanelData(booked),f.venue.id)[0].orderNumber,/^MX\d{8}$/);
});
test('saving another appointment never persists temporary occupancy from a different service',()=>{
 const f=fixture(),a=applyInventoryAction(f.data,f.action),b=applyInventoryAction(a,{...f.action,courtId:f.colorId,time:'11:00'});
 assert.ok(!Object.values(b.schedules).flat().some(s=>s.busy));
 const c=applyInventoryAction(b,{...f.action,state:'open'});
 assert.equal(beautySlots(c,f.venue,f.date,f.colorId).find(s=>s.time==='10:00').state,'open');
});
test('price snapshots, order notes and manual payment survive weekly calendar edits',()=>{
 const f=fixture();let data=applyInventoryAction(f.data,f.action);
 const order=venueOrders(beautyPanelData(data),f.venue.id)[0];
 data=applyInventoryAction(data,{type:'update-order',venueId:f.venue.id,date:f.date,courtId:f.courtId,time:'10:00',orderNumber:order.orderNumber,internalNote:'هماهنگ شد'});
 data=applyInventoryAction(data,{type:'record-payment',venueId:f.venue.id,date:f.date,courtId:f.courtId,time:'10:00',received:450000});
 data=applyInventoryAction(data,{type:'beauty-setup',venueId:f.venue.id,setup:{...f.setup,calendars:f.setup.calendars.map(c=>({...c,rows:c.rows.map(r=>({...r,price:900000}))}))}});
 const venue=data.venues.find(v=>v.id===f.venue.id),rows=beautySlots(data,venue,f.date,f.courtId);
 assert.equal(rows.find(s=>s.time==='10:00').price,450000);assert.equal(rows.find(s=>s.time==='11:00').price,900000);
 assert.equal(rows[0].internalNote,'هماهنگ شد');assert.equal(rows[0].payment.received,450000);
 assert.throws(()=>applyInventoryAction(data,{...f.action,state:'open'}));
});
test('orders remain reachable after deleting the weekly template; a used service cannot be removed',()=>{
 const f=fixture();let data=applyInventoryAction(f.data,f.action);
 data=applyInventoryAction(data,{type:'beauty-setup',venueId:f.venue.id,setup:{...f.setup,calendars:[]}});
 assert.equal(beautyPanelData(data).venues.find(v=>v.id===f.venue.id).courts.length,1);
 assert.equal(venueOrders(beautyPanelData(data),f.venue.id).length,1);
 assert.throws(()=>applyInventoryAction(data,{type:'delete-beauty-service',venueId:f.venue.id,serviceId:'haircut'}));
});
test('manual reservation edits preserve the order identity and release the old time',()=>{
 const f=fixture(),data=applyInventoryAction(f.data,f.action),order=venueOrders(beautyPanelData(data),f.venue.id)[0];
 const moved=applyInventoryAction(data,{type:'edit-reservation',venueId:f.venue.id,date:f.date,courtId:f.courtId,time:'10:00',target:{date:f.date,courtId:f.courtId,time:'11:00'},customer:f.action.customer,extras:[],received:null});
 const updated=venueOrders(beautyPanelData(moved),f.venue.id)[0];assert.equal(updated.time,'11:00');assert.equal(updated.orderNumber,order.orderNumber);
 assert.equal(beautySlots(moved,f.venue,f.date,f.colorId).find(s=>s.time==='10:00').state,'open');
});
test('transactional store enforces owner scope, past times and revision conflicts for beauty appointments',async()=>{
 const db=new PGlite();try{
  const f=fixture(),store=await createInventoryStore(db);const start=await store.read();
  await store.mutate({type:'beauty-setup',venueId:f.venue.id,setup:f.setup},start.revision,randomUUID(),f.venue.id);
  const before=await store.read();await assert.rejects(()=>store.mutate(f.action,before.revision,randomUUID(),'other'));
  await store.mutate(f.action,before.revision,randomUUID(),f.venue.id);
  await assert.rejects(()=>store.mutate({...f.action,courtId:f.colorId},before.revision,randomUUID(),f.venue.id));
  const after=await store.read();assert.equal(venueOrders(beautyPanelData(after.data),f.venue.id).length,1);
  await assert.rejects(()=>store.mutate({...f.action,date:'2020-01-01'},after.revision,randomUUID(),f.venue.id));
 }finally{await db.close();}
});

test('moving a reservation to a different service of the same specialist releases its previous capacity',()=>{
 const f=fixture(),data=applyInventoryAction(f.data,f.action);
 const moved=applyInventoryAction(data,{type:'edit-reservation',venueId:f.venue.id,date:f.date,courtId:f.courtId,time:'10:00',target:{date:f.date,courtId:f.colorId,time:'10:00'},customer:f.action.customer,extras:[],received:null});
 assert.equal(venueOrders(beautyPanelData(moved),f.venue.id)[0].courtId,f.colorId);
 assert.equal(beautySlots(moved,f.venue,f.date,f.courtId).find(s=>s.time==='10:00').busy,true);
});

test('a beauty salon connects using an active specialist and service calendar, without sport courts',()=>{
 const f=fixture();const venue={...f.venue,courts:[],published:true,torobStatus:'off'};
 const data={...f.data,venues:f.data.venues.map(v=>v.id===venue.id?venue:v)};
 const connected=applyInventoryAction(data,{type:'site-status',venueId:venue.id,torobStatus:'requested'});
 assert.equal(connected.venues.find(v=>v.id===venue.id).torobStatus,'requested');
 const unavailable={...data,venues:data.venues.map(v=>v.id===venue.id?{...v,beauty:{...v.beauty,calendars:[]}}:v)};
 assert.throws(()=>applyInventoryAction(unavailable,{type:'site-status',venueId:venue.id,torobStatus:'requested'}));
});
