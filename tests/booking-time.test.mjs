import {test} from 'node:test';import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';import {PGlite} from '@electric-sql/pglite';
import {slotHasStarted,todayTehran} from '../src/lib/sport/club-calendar.ts';
import {publicManagedSlots,initialInventory,scheduleKey} from '../src/lib/sport/demo-inventory.ts';
import {createInventoryStore} from '../src/lib/server/inventory-store.ts';
const date='2026-12-03',start=Date.parse(date+'T09:00:00+03:30');
test('booking closes at the Tehran start instant and handles the UTC date boundary',()=>{
 assert.equal(slotHasStarted(date,'09:00',start-1),false);assert.equal(slotHasStarted(date,'09:00',start),true);assert.equal(slotHasStarted(date,'09:00',start+1),true);
 assert.equal(todayTehran(Date.parse('2026-12-02T21:00:00Z')),'2026-12-03');
 assert.equal(slotHasStarted(date,'00:30',Date.parse('2026-12-02T21:00:00Z')),true);
 assert.equal(slotHasStarted('bad','bad',start),true);
});
test('public availability uses the server timestamp without changing stored capacity',()=>{
 const venue={...initialInventory.venues[0],calendars:[],siteSlug:'clock-test'},court=venue.courts[0],key=scheduleKey(venue.id,date,court.id);
 const slot={time:'09:00',duration:60,price:1000,state:'open',available:true,courtId:court.id};
 const data={...initialInventory,serverNow:start,venues:[venue],schedules:{[key]:[slot,{...slot,time:'10:00'}]}};
 const slots=publicManagedSlots(data,venue,date,court.sport,court.id);
 assert.equal(slots[0].available,false);assert.equal(slots[0].expired,true);assert.equal(slots[1].available,true);assert.equal(data.schedules[key][0].available,true);
 assert.equal(publicManagedSlots({...data,serverNow:start-1},venue,date,court.sport,court.id)[0].available,true);
});
test('server rejects a fresh booking after start despite a forged clock, but replays an earlier success',async()=>{
 const db=new PGlite();let now=start-1;try{
 const store=await createInventoryStore(db,()=>now),venue={...initialInventory.venues[0],calendars:[]},court=venue.courts[0],key=scheduleKey(venue.id,date,court.id);
 const data={...initialInventory,venues:[venue],schedules:{[key]:[{time:'09:00',duration:60,price:1000,state:'open',available:true,courtId:court.id}]}};
 await db.query('update sport_demo_inventory set data=$1::jsonb,revision=0 where id=1',[JSON.stringify(data)]);
 const action={type:'set-slot-state',venueId:venue.id,courtId:court.id,date,time:'09:00',state:'reserved',source:'phone',customer:{firstName:'تست',lastName:'زمان',phone:'09000000000'},extras:[],serverNow:0};
 now=start;await assert.rejects(store.mutate(action,0,randomUUID()),/زمان شروع این سانس گذشته/);assert.equal((await store.read()).revision,0);
 now=start-1;const id=randomUUID(),success=await store.mutate(action,0,id);assert.equal(success.revision,1);
 now=start+60000;const replay=await store.mutate(action,0,id);assert.equal(replay.revision,1);
 }finally{await db.close();}
});
