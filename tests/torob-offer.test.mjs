import {test} from 'node:test';import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {applyInventoryAction} from '../src/lib/booking/inventory-actions.ts';
import {initialInventory,scheduleKey} from '../src/lib/booking/demo-inventory.ts';
import {trialPeriod,scopedInventory} from '../src/lib/booking/mixin-model.ts';
import {torobBonusDays,offerPrice,filterDiscounts,emptyDiscountFilters} from '../src/lib/booking/discounts.ts';
import {todayTehran} from '../src/lib/booking/calendar.ts';
const base=initialInventory.venues.find(v=>v.connection==='mixin'),venue={...base,published:true,torobStatus:'connected',commerceReadiness:{enamadVerified:true,gatewayVerified:true,demo:true},siteSlug:'offer-fixture',calendars:[]};
const day=86400000,now=Date.now(),baseEnd=new Date(now+28*day).toISOString(),data={...initialInventory,venues:[venue],schedules:{}};
test('offer tiers grant 30–90 days once, keep a locked unlimited code and extend the current period',()=>{
 assert.deepEqual([10,20,30,40,50,60,70].map(torobBonusDays),[30,40,50,60,70,80,90]);for(const p of [0,15,80])assert.throws(()=>torobBonusDays(p));
 const next=applyInventoryAction(data,{type:'activate-torob-offer',venueId:venue.id,percent:10,baseEndsAt:baseEnd}),v=next.venues[0],d=v.discounts[0];
 assert.equal(Date.parse(v.torobOffer.bonusEndsAt),Date.parse(baseEnd)+30*day);assert.equal(d.code,'TOROB-BEAUTY');assert.equal(d.active,true);assert.equal(d.minimum,0);assert.equal(d.expiresOn,null);assert.equal(d.limit,null);
 assert.throws(()=>applyInventoryAction(next,{type:'activate-torob-offer',venueId:venue.id,percent:70}));
 assert.throws(()=>applyInventoryAction(next,{type:'save-discount',venueId:venue.id,discount:{...d,active:false}}));
 assert.throws(()=>applyInventoryAction(next,{type:'delete-discount',venueId:venue.id,discountId:d.id}));
 assert.throws(()=>applyInventoryAction(data,{type:'save-discount',venueId:venue.id,discount:{id:'discount-'+randomUUID(),code:'torob-beauty',type:'percent',value:10,minimum:0,limit:null,expiresOn:null,active:true}}));
 const period=trialPeriod({createdAt:new Date(now-2*day).toISOString(),trialEndsAt:baseEnd},v,now);assert.equal(period.remaining,58);assert.ok(period.totalDays>=period.remaining);
 assert.equal(scopedInventory({data:next,revision:1},venue.id).data.venues[0].discounts,undefined);
 assert.equal(scopedInventory({data:next,revision:1},venue.id).data.venues[0].torobOffer.percent,10);
 assert.equal(offerPrice(v,1000001),900001);
});
test('managed offer is applied at checkout without trusting client totals',()=>{
 const next=applyInventoryAction(data,{type:'activate-torob-offer',venueId:venue.id,percent:20,baseEndsAt:baseEnd}),v=next.venues[0],courtId=v.courts[0].id,date=todayTehran(),key=scheduleKey(v.id,date,courtId);
 const inventory={...next,schedules:{[key]:[{time:'20:00',duration:60,price:1000000,state:'open',available:true,courtId}]}};
 const a={type:'demo-checkout',venueId:v.id,courtId,date,time:'20:00',total:800000,extras:[],paymentId:randomUUID(),visitorId:'demo-athlete',customer:{firstName:'کاربر',lastName:'آزمایشی',phone:'09000000000'}};
 assert.throws(()=>applyInventoryAction(inventory,{...a,total:1}));
 const booked=applyInventoryAction(inventory,a);assert.equal(booked.schedules[key][0].discount.code,'TOROB-BEAUTY');assert.equal(booked.schedules[key][0].payment.received,800000);
});
test('discount filters combine alternatives within a group and requirements across groups',()=>{
 const codes=[{id:'1',code:'ONE',type:'percent',active:true,expiresOn:null,limit:null,used:0},{id:'2',code:'TWO',type:'fixed',active:false,expiresOn:'2000-01-01',limit:1,used:1},{id:'3',code:'TOROB-BEAUTY',type:'percent',active:true,expiresOn:null,limit:null,used:0,managedBy:'torob'}];
 assert.equal(filterDiscounts(codes,{...emptyDiscountFilters,status:['active']},'',todayTehran()).length,2);
 assert.equal(filterDiscounts(codes,{...emptyDiscountFilters,status:['expired','inactive'],type:['fixed']},'',todayTehran()).length,1);
 assert.equal(filterDiscounts(codes,{...emptyDiscountFilters,origin:['torob']},'toro',todayTehran())[0].code,'TOROB-BEAUTY');
});
test('padel court surfaces can be edited beyond artificial turf',()=>{
 const padel=venue.courts.find(c=>c.sport==='padel');assert.ok(padel);
 const edited=applyInventoryAction(data,{type:'update-venue',venue:{...venue,courts:venue.courts.map(c=>c.id===padel.id?{...c,surface:'هاردکورت'}:c)}});
 assert.equal(edited.venues[0].courts.find(c=>c.id===padel.id).surface,'هاردکورت');
});
test('end-date filters include dates through the chosen day and keep unlimited codes separate',()=>{
 const codes=[{code:'OPEN',type:'percent',active:true,expiresOn:null,limit:null,used:0},{code:'EARLY',type:'percent',active:true,expiresOn:'2026-12-01',limit:null,used:0},{code:'LATE',type:'percent',active:true,expiresOn:'2026-12-20',limit:null,used:0}];
 assert.deepEqual(filterDiscounts(codes,{...emptyDiscountFilters,expiry:['until:2026-12-03']},'','2026-12-03').map(c=>c.code),['EARLY']);
 assert.deepEqual(filterDiscounts(codes,{...emptyDiscountFilters,expiry:['unlimited']},'','2026-12-03').map(c=>c.code),['OPEN']);
});

test('disconnect hides the offer, removes rewards and reconnect never reactivates or resets them',()=>{
 const account={createdAt:new Date(now-2*day).toISOString(),trialEndsAt:new Date(now+5*day).toISOString()};
 const connected={...venue,connectionTrialGrantedAt:new Date(now).toISOString()};
 const fixture={...data,venues:[connected]};
 const start=applyInventoryAction(fixture,{type:'activate-torob-offer',venueId:venue.id,percent:70,baseEndsAt:new Date(now+35*day).toISOString()});
 const original=start.venues[0].torobOffer;
 assert.equal(trialPeriod(account,start.venues[0],now+10*day).remaining,115);
 assert.equal(trialPeriod(account,start.venues[0],now).totalDays,127);
 const off=applyInventoryAction(start,{type:'site-status',venueId:venue.id,torobStatus:'off'});
 assert.equal(off.venues[0].discounts[0].active,false);
 assert.equal(offerPrice(off.venues[0],1000),1000);
 assert.equal(scopedInventory({data:off,revision:1},venue.id).data.venues[0].torobOffer,undefined);
 assert.equal(trialPeriod(account,off.venues[0],now+10*day).remaining,0);
 assert.equal(trialPeriod(account,off.venues[0],now).totalDays,7);
 const requested=applyInventoryAction(off,{type:'site-status',venueId:venue.id,torobStatus:'requested'});
 const reconnected=applyInventoryAction(requested,{type:'site-status',venueId:venue.id,torobStatus:'connected'});
 assert.equal(reconnected.venues[0].torobOffer.active,false);
 assert.equal(trialPeriod(account,reconnected.venues[0],now+10*day).remaining,25);
 const again=applyInventoryAction(reconnected,{type:'activate-torob-offer',venueId:venue.id,percent:10,baseEndsAt:new Date(now+999*day).toISOString()});
 assert.equal(again.venues[0].torobOffer.activatedAt,original.activatedAt);
 assert.equal(Date.parse(again.venues[0].torobOffer.bonusEndsAt),Date.parse(original.bonusEndsAt)-60*day);
 assert.equal(trialPeriod(account,again.venues[0],now+10*day).remaining,55);
 assert.equal(trialPeriod(account,again.venues[0],now).totalDays,67);
 assert.equal(trialPeriod(account,again.venues[0],now+200*day).remaining,0);
});
test('changing the reward adjusts its original deadline, preserves usage and protects paid periods',()=>{
 const start=applyInventoryAction(data,{type:'activate-torob-offer',venueId:venue.id,percent:70,baseEndsAt:baseEnd});
 start.venues[0].discounts[0].used=5;
 const smaller=applyInventoryAction(start,{type:'change-torob-offer',venueId:venue.id,percent:10});
 assert.equal(Date.parse(smaller.venues[0].torobOffer.bonusEndsAt),Date.parse(start.venues[0].torobOffer.bonusEndsAt)-60*day);
 assert.equal(smaller.venues[0].discounts[0].used,5);
 const larger=applyInventoryAction(smaller,{type:'change-torob-offer',venueId:venue.id,percent:70});
 assert.equal(larger.venues[0].torobOffer.bonusEndsAt,start.venues[0].torobOffer.bonusEndsAt);
 const account={createdAt:new Date(now-2*day).toISOString(),trialEndsAt:baseEnd};
 for(const days of [90,365]){
 const subscription={plan:days===90?'quarterly':'annual',startsAt:new Date(now).toISOString(),endsAt:new Date(now+days*day).toISOString()};
 const period=trialPeriod(account,{...smaller.venues[0],torobStatus:'off',subscription},now+10*day);
 assert.equal(period.remaining,days-10);assert.equal(period.totalDays,days);
 }
 assert.throws(()=>applyInventoryAction(data,{type:'change-torob-offer',venueId:venue.id,percent:30}));
});

test('removing the last unused court also suspends the managed offer before a later reconnect',()=>{
 let current=applyInventoryAction(data,{type:'activate-torob-offer',venueId:venue.id,percent:20,baseEndsAt:baseEnd});
 for(const court of venue.courts)current=applyInventoryAction(current,{type:'delete-court',venueId:venue.id,courtId:court.id});
 const v=current.venues[0];assert.equal(v.torobStatus,'off');assert.equal(v.published,false);assert.equal(v.torobOffer.active,false);assert.equal(v.discounts[0].active,false);
});
