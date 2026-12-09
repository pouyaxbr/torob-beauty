import {test} from 'node:test';import assert from 'node:assert/strict';import {PGlite} from '@electric-sql/pglite';
import {shopperOrders,createShopperAccounts} from '../src/lib/server/shopper-account.ts';
import {initialInventory,scheduleKey} from '../src/lib/booking/demo-inventory.ts';
test('shopper orders are scoped to both identity and venue and never include internal notes or another customer',()=>{
 const v=initialInventory.venues[0],court=v.courts[0],order={time:'20:00',duration:60,price:1000,state:'reserved',available:false,courtId:court.id,orderNumber:'MX01',visitorId:'demo-athlete',internalNote:'private',customer:{firstName:'secret',lastName:'name',phone:'09111111111'}};
 const data={...initialInventory,venues:[v],schedules:{[scheduleKey(v.id,'2026-12-03',court.id)]:[order,{...order,time:'21:00',visitorId:'other',orderNumber:'MX02'}],[scheduleKey('other-venue','2026-12-03',court.id)]:[{...order,orderNumber:'MX03'}]}};
 const rows=shopperOrders(data,v.id,'demo-athlete');assert.equal(rows.length,1);assert.equal(rows[0].orderNumber,'MX01');assert.equal(rows[0].internalNote,undefined);assert.equal(rows[0].customer,undefined);assert.equal(rows[0].visitorId,undefined);
});
test('shopper profile validates Persian mobile input and persists independently of manager accounts',async()=>{
 const db=new PGlite();try{const shoppers=await createShopperAccounts(db);await assert.rejects(shoppers.update('demo-athlete',{firstName:'الف',lastName:'تست',phone:'12'}));
 const saved=await shoppers.update('demo-athlete',{firstName:'ورزشکار',lastName:'آزمایشی',phone:'۰۹۱۲۳۴۵۶۷۸۹'});assert.equal(saved.phone,'09123456789');assert.equal((await shoppers.profile('demo-athlete')).name,'ورزشکار آزمایشی');}finally{await db.close();}
});
