import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {createInventoryService} from '../src/lib/server/inventory-service.ts';
import {initialInventory,scheduleKey} from '../src/lib/booking/demo-inventory.ts';
import {shiftDate} from '../src/lib/booking/catalog.ts';
import {todayTehran} from '../src/lib/booking/calendar.ts';
import {serviceUrl} from '../src/lib/service-url.ts';
const key='inventory-service-test-key-32-characters';
test('service URL preserves a cloud function prefix and local server routes',()=>{
 assert.equal(String(serviceUrl('/inventory','https://mixin.example/api/service/')),'https://mixin.example/api/service/inventory');
 assert.equal(String(serviceUrl('/inventory','http://127.0.0.1:3101')),'http://127.0.0.1:3101/inventory');
});
test('shared HTTP handler authenticates, rejects oversized writes and preserves concurrent capacity and retries',async()=>{
 const db=new PGlite();try{
 const handle=await createInventoryService(db,key);
 const request=(path,method='GET',body,session)=>handle(new Request('http://backend.test'+path,{method,headers:{authorization:'Bearer '+key,'content-type':'application/json',...(session?{'x-mixin-session':session}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})}));
 assert.equal((await handle(new Request('http://backend.test/inventory'))).status,401);
 assert.equal((await request('/owner-inventory')).status,401);
 const owner=await (await request('/register','POST',{email:'owner@example.test',name:'مالک تست',password:'test-only-password-123'})).json();assert.ok(owner.token);
 const huge=await request('/owner-inventory','PATCH',{data:'x'.repeat(33000)},owner.token);assert.equal(huge.status,413);
 const venue={...initialInventory.venues.find(v=>v.connection==='mixin'),published:true,commerceReadiness:{enamadVerified:true,gatewayVerified:true,demo:true},torobOffer:undefined,discounts:[],calendars:[]};
 const date=shiftDate(todayTehran(),1),courtId=venue.courts[0].id,slotKey=scheduleKey(venue.id,date,courtId);
 const data={...initialInventory,venues:[venue],schedules:{[slotKey]:[{time:'20:00',duration:60,price:1000000,state:'open',available:true,courtId}]}};
 await db.query('update sport_demo_inventory set data=$1::jsonb,revision=500 where id=1',[JSON.stringify(data)]);
 const payload={venueId:venue.id,date,courtId,time:'20:00',total:1000000,extras:[],visitorId:'demo-athlete',revision:500};
 const ids=Array.from({length:8},randomUUID);
 const responses=await Promise.all(ids.map(requestId=>request('/public-checkout','POST',{...payload,requestId})));
 assert.equal(responses.filter(r=>r.status===200).length,1);assert.equal(responses.filter(r=>r.status===409).length,7);
 const winner=responses.findIndex(r=>r.status===200),receipt=await responses[winner].json();assert.ok(receipt.orderNumber);
 const retry=await request('/public-checkout','POST',{...payload,requestId:ids[winner]});assert.equal(retry.status,200);assert.deepEqual(await retry.json(),receipt);
 assert.equal((await request('/public-checkout','POST',{...payload,requestId:randomUUID(),visitorId:'other'})).status,401);
 const again=await createInventoryService(db,key);const persisted=await again(new Request('http://backend.test/inventory',{headers:{authorization:'Bearer '+key}}));
 assert.equal((await persisted.json()).data.schedules[slotKey][0].orderNumber,receipt.orderNumber);
 }finally{await db.close();}
});
test('owner reward writes ignore a forged expiry and recompute credit under the inventory lock',async()=>{
 const db=new PGlite();try{
 const handle=await createInventoryService(db,key);
 const call=(path,method='GET',body,token)=>handle(new Request('http://backend.test'+path,{method,headers:{authorization:'Bearer '+key,'content-type':'application/json',...(token?{'x-mixin-session':token}:{})},...(body?{body:JSON.stringify(body)}:{})}));
 const {token,account}=await (await call('/register','POST',{email:'credit@example.test',name:'تست اشتراک',password:'test-only-password-123'})).json();
 const venue={...initialInventory.venues.find(v=>v.connection==='mixin'),published:true,torobStatus:'connected',connectionTrialGrantedAt:new Date().toISOString(),torobOffer:undefined,discounts:[]};
 await db.query('update mixin_accounts set venue_id=$1 where id=$2',[venue.id,account.id]);
 await db.query('update sport_demo_inventory set data=$1::jsonb where id=1',[JSON.stringify({...initialInventory,venues:[venue],schedules:{}})]);
 async function mutate(action){const snapshot=await (await call('/owner-inventory','GET',undefined,token)).json();return call('/owner-inventory','PATCH',{action,revision:snapshot.revision,requestId:randomUUID()},token);}
 const result=await mutate({type:'activate-torob-offer',venueId:venue.id,percent:70,baseEndsAt:'2099-01-01T00:00:00Z'});assert.equal(result.status,200);
 const first=(await result.json()).data.venues[0];assert.ok(Date.parse(first.torobOffer.bonusEndsAt)<Date.now()+128*86400000);
 assert.equal((await mutate({type:'change-torob-offer',venueId:'other',percent:10})).status,403);
 const off=await mutate({type:'site-status',venueId:venue.id,torobStatus:'off'});assert.equal((await off.json()).data.venues[0].discounts[0].active,false);
 assert.equal((await mutate({type:'change-torob-offer',venueId:venue.id,percent:10})).status,400);
 }finally{await db.close();}
});
