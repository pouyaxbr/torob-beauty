import {test} from 'node:test';import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {createBookingHandoff} from '../src/lib/server/booking-handoff.ts';
import {initialInventory} from '../src/lib/booking/demo-inventory.ts';
test('booking handoff is short lived, one use, server scoped and cannot redirect outside the club',async()=>{
 const db=new PGlite();try{
 const handoff=await createBookingHandoff(db),venue={...initialInventory.venues[0],published:true,torobStatus:'connected',siteSlug:'handoff-fixture'};
 const data={...initialInventory,venues:[venue]},input={venueId:venue.id,visitorId:'demo-athlete',selection:{court:'court-1',date:'2026-12-03',time:'20:00',extras:'{"racket":2}',theme:'dark',redirect:'https://evil.test',ticket:'forged'}};
 await assert.rejects(handoff.issue(data,{...input,visitorId:'other'}));
 await assert.rejects(handoff.issue({...data,venues:[{...venue,torobStatus:'off'}]},input));
 const token=await handoff.issue(data,input),claims=await handoff.consume(token);
 assert.equal(claims.visitorId,'demo-athlete');assert.ok(claims.path.startsWith('/mixin/sites/handoff-fixture?'));
 const target=new URL(claims.path,'https://mixin.example');assert.equal(target.origin,'https://mixin.example');assert.equal(target.searchParams.get('theme'),'dark');assert.equal(target.searchParams.get('redirect'),null);assert.equal(target.searchParams.get('ticket'),null);
 assert.equal(await handoff.consume(token),null);assert.equal(await handoff.consume('bad-token'),null);
 const expired=await handoff.issue(data,input);await db.query("update mixin_booking_handoffs set expires_at=now()-interval '1 second'");assert.equal(await handoff.consume(expired),null);
 const race=await handoff.issue(data,input),results=await Promise.all([handoff.consume(race),handoff.consume(race)]);assert.equal(results.filter(Boolean).length,1);
 }finally{await db.close();}
});
