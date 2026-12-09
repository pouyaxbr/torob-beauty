import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {createInventoryStore} from '../src/lib/server/inventory-store.ts';
import {applyInventoryAction} from '../src/lib/booking/inventory-actions.ts';
import {initialInventory,scheduleKey} from '../src/lib/booking/demo-inventory.ts';
import {todayTehran} from '../src/lib/booking/calendar.ts';
import {createVisitorToken,readVisitorToken} from '../src/lib/server/visitor-session.ts';
const base=initialInventory.venues.find(v=>v.connection==='mixin');
const venue={...base,siteSlug:'checkout-test',published:true,bookingWindowDays:14,calendars:[],commerceReadiness:{enamadVerified:true,gatewayVerified:true,demo:true},services:[{id:'racket-test',name:'اجاره راکت',enabled:true,unit:'each',capacity:2,price:120000}]};
const date=todayTehran(),courtId=venue.courts[0].id,key=scheduleKey(venue.id,date,courtId);
const data={...initialInventory,venues:[venue],schedules:{[key]:[{time:'20:00',duration:60,price:500000,available:true,state:'open',courtId}]}};
const action=()=>({type:'demo-checkout',venueId:venue.id,courtId,date,time:'20:00',total:620000,extras:[{id:'racket-test',quantity:1}],customer:{firstName:'کاربر',lastName:'آزمایشی',phone:'09000000000'},paymentId:randomUUID()});
test('sandbox checkout checks gateway, price, date, stock and preserves data on rejection',()=>{
 const request=action(),result=applyInventoryAction(data,request),order=result.schedules[key][0];
 assert.equal(order.source,'online');assert.equal(order.payment.received,620000);assert.equal(order.payment.gateway.provider,'نقدی آزمایشی');assert.ok(order.orderNumber);assert.equal(data.schedules[key][0].state,'open');
 assert.throws(()=>applyInventoryAction(result,action()));
 for(const invalid of [{total:1},{extras:[{id:'racket-test',quantity:3}]},{date:'2000-01-01'},{paymentId:'bad'}])assert.throws(()=>applyInventoryAction(data,{...request,...invalid}));
 assert.throws(()=>applyInventoryAction({...data,venues:[{...venue,commerceReadiness:{enamadVerified:true,gatewayVerified:true}}]},request));
 assert.throws(()=>applyInventoryAction({...data,venues:[{...venue,published:false}]},request));
});
test('commerce demo is ordered and explicitly marked as simulated',()=>{
 const fresh={...data,venues:[{...venue,commerceReadiness:undefined}]};
 assert.throws(()=>applyInventoryAction(fresh,{type:'demo-commerce',venueId:venue.id,step:'gateway'}));
 const verified=applyInventoryAction(fresh,{type:'demo-commerce',venueId:venue.id,step:'enamad'});
 assert.equal(verified.venues[0].commerceReadiness.gatewayVerified,false);
 const connected=applyInventoryAction(verified,{type:'demo-commerce',venueId:venue.id,step:'gateway'});
 assert.deepEqual(connected.venues[0].commerceReadiness,{enamadVerified:true,gatewayVerified:true,gatewayTypes:['cash'],demo:true});
});
test('signed demo visitor expires and rejects token tampering or a different key',()=>{
 const token=createVisitorToken('fixture-only-key',1000);
 assert.equal(readVisitorToken(token,'fixture-only-key',1001).id,'demo-athlete');
 assert.equal(readVisitorToken(token.split('.')[0]+'.'+'آ'.repeat(43),'fixture-only-key',1001),null);
 assert.equal(readVisitorToken(token,'other-key',1001),null);assert.equal(readVisitorToken(token+'x','fixture-only-key',1001),null);assert.equal(readVisitorToken(token,'fixture-only-key',86401001),null);
});
test('checkout is atomic, persists once, and returns the same order on retry',async()=>{
 const db=new PGlite();
 try{const store=await createInventoryStore(db,()=>Date.parse(date+"T00:00:00+03:30"));await db.query('update sport_demo_inventory set data=$1::jsonb,revision=0 where id=1',[JSON.stringify(data)]);
 const a=action(),b=action();const results=await Promise.allSettled([store.mutate(a,0,a.paymentId),store.mutate(b,0,b.paymentId)]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 const winner=results[0].status==='fulfilled'?a:b;
 const snapshot=await store.read();const repeat=await store.mutate(winner,0,winner.paymentId);
 assert.equal(repeat.revision,snapshot.revision);assert.equal(repeat.data.schedules[key][0].orderNumber,snapshot.data.schedules[key][0].orderNumber);
 }finally{await db.close();}
});

test('installment checkout requires an active matching gateway and records its provider',()=>{
 const disconnected=applyInventoryAction(data,{type:'demo-commerce',venueId:venue.id,step:'gateway',gatewayTypes:[]});
 assert.throws(()=>applyInventoryAction(disconnected,action()));
 const connected=applyInventoryAction(data,{type:'demo-commerce',venueId:venue.id,step:'gateway',gatewayTypes:['installment']});
 assert.throws(()=>applyInventoryAction(connected,action()));
 const result=applyInventoryAction(connected,{...action(),gatewayType:'installment'});
 assert.equal(result.schedules[key][0].payment.gateway.provider,'قسطی آزمایشی');
 assert.throws(()=>applyInventoryAction(data,{type:'demo-commerce',venueId:venue.id,step:'gateway',gatewayTypes:['unrecognized']}));
});
