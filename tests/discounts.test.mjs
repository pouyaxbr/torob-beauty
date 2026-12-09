import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {createInventoryStore} from '../src/lib/server/inventory-store.ts';
import {discountQuote} from '../src/lib/booking/discounts.ts';
import {applyInventoryAction} from '../src/lib/booking/inventory-actions.ts';
import {initialInventory,scheduleKey} from '../src/lib/booking/demo-inventory.ts';
import {todayTehran} from '../src/lib/booking/calendar.ts';
import {scopedInventory} from '../src/lib/booking/mixin-model.ts';
import {orderTotal,paymentStatus} from '../src/lib/booking/orders.ts';
const today=todayTehran(),id='discount-'+randomUUID();
const coupon={id,code:'SPORT10',type:'percent',value:10,minimum:500000,limit:1,expiresOn:null,active:true,used:0};
const base=initialInventory.venues.find(v=>v.connection==='mixin');
const venue={...base,siteSlug:'discount-fixture',published:true,calendars:[],discounts:[coupon],commerceReadiness:{enamadVerified:true,gatewayVerified:true,demo:true}};
const courtId=venue.courts[0].id,key=scheduleKey(venue.id,today,courtId);
const data={...initialInventory,venues:[venue],schedules:{[key]:['20:00','21:00'].map(time=>({time,duration:60,price:1000000,available:true,state:'open',courtId}))}};
const action=(time='20:00')=>({type:'demo-checkout',venueId:venue.id,courtId,date:today,time,total:900000,extras:[],customer:{firstName:'کاربر',lastName:'آزمایشی',phone:'09000000000'},paymentId:randomUUID(),voucher:'sport10'});
test('discount quote normalizes codes, caps fixed discounts and enforces minimum, expiry and quota',()=>{
 assert.equal(discountQuote([coupon],' sport10 ',1000000,today).amount,100000);
 assert.equal(discountQuote([{...coupon,type:'fixed',value:2000000}],'SPORT10',1000000,today).amount,1000000);
 for(const invalid of [{...coupon,active:false},{...coupon,expiresOn:'2000-01-01'},{...coupon,used:1}])assert.throws(()=>discountQuote([invalid],'SPORT10',1000000,today));
 assert.throws(()=>discountQuote([coupon],'SPORT10',400000,today));
});
test('saving a code protects usage and uniqueness; historical discount survives deletion',()=>{
 const added=applyInventoryAction({...data,venues:[{...venue,discounts:[]}]},{type:'save-discount',venueId:venue.id,discount:{...coupon,code:'sport10',used:999}});
 assert.equal(added.venues[0].discounts[0].code,'SPORT10');assert.equal(added.venues[0].discounts[0].used,0);
 assert.throws(()=>applyInventoryAction(data,{type:'save-discount',venueId:venue.id,discount:{...coupon,id:'discount-'+randomUUID()}}));
 assert.throws(()=>applyInventoryAction(data,{type:'save-discount',venueId:venue.id,discount:{...coupon,value:101}}));
 const booked=applyInventoryAction(data,action()),order=booked.schedules[key][0];
 assert.equal(orderTotal(order),900000);assert.equal(paymentStatus(order),'paid');assert.equal(booked.venues[0].discounts[0].used,1);
 assert.throws(()=>applyInventoryAction(booked,action('21:00')));
 const deleted=applyInventoryAction(booked,{type:'delete-discount',venueId:venue.id,discountId:id});
 assert.equal(orderTotal(deleted.schedules[key][0]),900000);assert.equal(deleted.schedules[key][0].discount.code,'SPORT10');
 const publicView=scopedInventory({data:booked,revision:1},venue.id);
 assert.equal(publicView.data.venues[0].discounts,undefined);assert.equal(publicView.data.schedules[key][0].discount,undefined);
});
test('coupon limit and order reservation are atomic and retries do not consume twice',async()=>{
 const db=new PGlite();try{
 const store=await createInventoryStore(db,()=>Date.parse(today+"T00:00:00+03:30"));await db.query('update sport_demo_inventory set data=$1::jsonb,revision=0 where id=1',[JSON.stringify(data)]);
 const a=action(),b=action('21:00');const results=await Promise.allSettled([store.mutate(a,0,a.paymentId),store.mutate(b,0,b.paymentId)]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 const winner=results[0].status==='fulfilled'?a:b,loser=results[0].status==='fulfilled'?b:a;
 const snapshot=await store.read();await assert.rejects(store.mutate(loser,snapshot.revision,loser.paymentId));
 const replay=await store.mutate(winner,0,winner.paymentId);assert.equal(replay.data.venues[0].discounts[0].used,1);assert.equal(replay.data.schedules[key].filter(s=>s.state==='reserved').length,1);
 }finally{await db.close();}
});
