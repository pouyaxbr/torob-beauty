import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {createInventoryService} from '../src/lib/server/inventory-service.ts';
import {salonPath,salonSiteData} from '../src/lib/beauty/site.ts';
import {beautyResourceId} from '../src/lib/beauty/appointments.ts';
import {managedSlots,initialInventory} from '../src/lib/booking/demo-inventory.ts';
import {rollingCalendarDates} from '../src/lib/booking/calendar.ts';
import {migrateManagedDiscountCodes,torobOfferCode} from '../src/lib/booking/discounts.ts';
const key='test-service-key-for-beauty-site-12345';
test('beauty onboarding, publication, public booking and owner order share the existing service',async()=>{
 const db=new PGlite();try{
  const handle=await createInventoryService(db,key);
  let token='';
  async function call(path,body,method=body?'POST':'GET'){
   const response=await handle(new Request('http://local'+path,{method,headers:{authorization:'Bearer '+key,'x-mixin-session':token,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}));
   const value=await response.json();assert.equal(response.status,200,JSON.stringify(value));return value;
  }
  const registered=await call('/register',{name:'مدیر سالن نمونه',email:'beauty@example.test',password:'Test-only-beauty-password-123'});token=registered.token;
  await call('/onboarding',{activity:'beauty',audiences:['women','men'],serviceIds:['haircut','skin-care'],facilities:['پارکینگ'],clubName:'سالن نمونه',slug:'beauty-demo',coordinate:[35.76,51.38],district:'تهران، محدوده ونک'});
  let inventory=await call('/owner-inventory');let venue=inventory.data.venues[0];
  assert.deepEqual(venue.sports,[]);assert.equal(salonPath(venue),'/sites/beauty/beauty-demo');
  const staffId='staff-'+randomUUID(),dates=rollingCalendarDates(30),date=dates[1];
  async function save(action){inventory=await call('/owner-inventory',{action,revision:inventory.revision,requestId:randomUUID()},'PATCH');venue=inventory.data.venues[0];}
  await save({type:'beauty-setup',venueId:venue.id,setup:{...venue.beauty,staff:[{id:staffId,name:'نگار احمدی',active:true}],calendars:[{id:'calendar-'+randomUUID(),name:'برنامه هفتگی',staffIds:[staffId],serviceIds:['haircut'],from:dates[0],to:dates.at(-1),rolling:true,rows:[{start:'10:00',end:'10:45',price:500000,days:[0,1,2,3,4,5,6]}]}]}});
  await save({type:'demo-commerce',venueId:venue.id,step:'enamad'});await save({type:'demo-commerce',venueId:venue.id,step:'gateway'});
  await save({type:'site-status',venueId:venue.id,published:true});await save({type:'site-status',venueId:venue.id,torobStatus:'requested'});await save({type:'site-status',venueId:venue.id,torobStatus:'connected'});
  await save({type:'activate-torob-offer',venueId:venue.id,percent:20});
  assert.equal(venue.discounts.find(d=>d.managedBy==='torob').code,'TOROB-BEAUTY');
  const site=await call('/site?slug=beauty-demo'),publicData=salonSiteData(site.data),resourceId=beautyResourceId(staffId,'haircut');
  assert.equal(publicData.venues[0].courts.length,1);assert.equal(managedSlots(publicData,publicData.venues[0],date,'tennis',resourceId)[0].price,500000);
  const order=await call('/public-checkout',{venueId:venue.id,visitorId:'demo-athlete',date,courtId:resourceId,time:'10:00',total:400000,extras:[],revision:site.revision,requestId:randomUUID(),voucher:torobOfferCode});assert.match(order.orderNumber,/^MX/);
  inventory=await call('/owner-inventory');const booked=Object.values(inventory.data.schedules).flat().find(s=>s.orderNumber===order.orderNumber);assert.equal(booked.source,'online');assert.equal(booked.discount.code,'TOROB-BEAUTY');assert.equal(booked.payment.received,400000);
  const publicAfter=await call('/site?slug=beauty-demo');assert.ok(!Object.values(publicAfter.data.schedules).flat().some(s=>s.customer||s.payment));
 }finally{await db.close();}
});
test('managed discount rename preserves expiry, usage, benefits and old receipts',()=>{
 const venue=initialInventory.venues[0],old={id:'managed',code:'TOROBSPORT',managedBy:'torob',used:7,active:false,type:'percent',value:30,minimum:0,limit:null,expiresOn:null};
 const data={...initialInventory,venues:[{...venue,discounts:[old],torobOffer:{percent:30,bonusDays:50,activatedAt:'2026-01-01',bonusEndsAt:'2026-03-01',active:false}}]};
 const next=migrateManagedDiscountCodes(data);assert.equal(next.venues[0].discounts[0].code,torobOfferCode);assert.equal(next.venues[0].discounts[0].used,7);assert.equal(next.venues[0].discounts[0].active,false);assert.deepEqual(next.venues[0].torobOffer,data.venues[0].torobOffer);assert.equal(migrateManagedDiscountCodes(next),next);
});
