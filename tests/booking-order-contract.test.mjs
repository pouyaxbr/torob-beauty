import {test} from 'node:test';import assert from 'node:assert/strict';
import {mixinPath} from '../src/lib/mixin-path.ts';
import {backfillBookingOrderNumbers,bookingOrders} from '../src/lib/beauty/booking-orders.ts';
import {initialInventory} from '../src/lib/booking/demo-inventory.ts';
import {venueOrders} from '../src/lib/booking/orders.ts';
test('dedicated Mixin paths preserve pricing anchors and local shared routes',()=>{const before=process.env.NEXT_PUBLIC_SITE_MODE;try{process.env.NEXT_PUBLIC_SITE_MODE='mixin';assert.equal(mixinPath('/mixin'),'/');assert.equal(mixinPath('/mixin#plans'),'/#plans');assert.equal(mixinPath('/mixin/admin?section=connection'),'/admin?section=connection');assert.equal(mixinPath('/api/mixin/session'),'/api/mixin/session');process.env.NEXT_PUBLIC_SITE_MODE='beauty';assert.equal(mixinPath('/mixin/admin'),'/mixin/admin');}finally{if(before===undefined)delete process.env.NEXT_PUBLIC_SITE_MODE;else process.env.NEXT_PUBLIC_SITE_MODE=before;}});
test('legacy grouped reservations gain one number without losing their individual IDs, prices or schedules',()=>{
 const v=initialInventory.venues[0],date='2026-12-07',courtId=v.courts[0].id;
 const slot=(time,orderNumber)=>({courtId,time,duration:45,price:500000,available:false,state:'reserved',source:'online',orderNumber,bookingGroup:'same-payment'});
 const data={...initialInventory,venues:[v],schedules:{[`${v.id}/${date}/${courtId}`]:[slot('10:00','MX00000019'),slot('11:00','MX00000020')]}},copy=JSON.stringify(data);
 const migrated=backfillBookingOrderNumbers(data),rows=venueOrders(migrated,v.id);assert.equal(bookingOrders(rows).length,1);assert.deepEqual(rows.map(s=>s.bookingOrderNumber),['MX00000019','MX00000019']);assert.deepEqual(rows.map(s=>s.orderNumber),['MX00000019','MX00000020']);assert.equal(JSON.stringify(data),copy);assert.equal(backfillBookingOrderNumbers(migrated),migrated);
});
