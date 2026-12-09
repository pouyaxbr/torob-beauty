import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {beautySetup,validateBeautySetup} from '../src/lib/beauty/mixin.ts';
import {initialInventory} from '../src/lib/booking/demo-inventory.ts';
import {applyInventoryAction} from '../src/lib/booking/inventory-actions.ts';
import {createInventoryStore} from '../src/lib/server/inventory-store.ts';
import {todayTehran,rollingCalendarDates} from '../src/lib/booking/calendar.ts';
function fixture(){const dates=rollingCalendarDates(14,todayTehran());const staffId='staff-'+randomUUID();return {audience:'women',staff:[{id:staffId,name:'نگار احمدی',active:true}],serviceIds:['haircut','color'],disabledServiceIds:[],calendars:[{id:'calendar-'+randomUUID(),name:'برنامه هفتگی',staffIds:[staffId],serviceIds:['haircut'],from:dates[0],to:dates.at(-1),rows:[{start:'10:00',end:'10:45',days:[0,1,2],price:450000,dayPrices:{0:450000,1:500000,2:450000}}]}]};}
test('calendar keeps its day prices and links a specialist with services',()=>{const setup=fixture();assert.deepEqual(validateBeautySetup(setup).calendars[0].rows,setup.calendars[0].rows);assert.deepEqual(beautySetup().staff,[]);});
test('unknown specialists, unavailable service categories and overlapping weekly ranges are rejected',()=>{
 const setup=fixture();assert.throws(()=>validateBeautySetup({...setup,staff:[]}));
 assert.throws(()=>validateBeautySetup({...setup,audience:'men',serviceIds:['lash-lift']}));
 assert.throws(()=>validateBeautySetup({...setup,calendars:[{...setup.calendars[0],rows:[...setup.calendars[0].rows,{start:'10:15',end:'11:00',days:[0],price:1000}]}]}));
 assert.throws(()=>validateBeautySetup({...setup,calendars:[{...setup.calendars[0],serviceIds:[]}]}));
});
test('beauty setup is additive and does not rewrite sport resources or reservations',()=>{const venue=initialInventory.venues.find(v=>v.connection==='mixin');const data=applyInventoryAction(initialInventory,{type:'beauty-setup',venueId:venue.id,setup:fixture()});assert.deepEqual(data.schedules,initialInventory.schedules);assert.deepEqual(data.venues.find(v=>v.id===venue.id).courts,venue.courts);assert.ok(data.venues.find(v=>v.id===venue.id).beauty.staff.length);});
test('owner changes persist through the existing transactional store and stay venue scoped',async()=>{
 const db=new PGlite();try{const store=await createInventoryStore(db),before=await store.read(),venue=before.data.venues.find(v=>v.connection==='mixin'),setup=fixture();
 const action={type:'beauty-setup',venueId:venue.id,setup};
 await assert.rejects(()=>store.mutate(action,before.revision,randomUUID(),'someone-else'));
 await store.mutate(action,before.revision,randomUUID(),venue.id);
 const after=await store.read();assert.deepEqual(after.data.venues.find(v=>v.id===venue.id).beauty,validateBeautySetup(setup));
 }finally{await db.close();}
});

test('both audiences share services; calendar is the only source of specialist links',()=>{
 const setup=fixture();setup.audiences=['women','men'];setup.serviceIds.push('beard');setup.serviceDetails={color:{description:' رنگ مو ',staffIds:[setup.staff[0].id]}};
 const clean=validateBeautySetup(setup);assert.equal(clean.serviceDetails,undefined);assert.deepEqual(clean.audiences,['women','men']);
 assert.throws(()=>validateBeautySetup({...setup,audiences:['women']}));
 assert.equal(validateBeautySetup({...setup,serviceDetails:{color:{description:'',staffIds:['unknown']}}}).serviceDetails,undefined);
});
test('beauty audience settings persist without replacing calendars or old sport records',()=>{
 const venue=initialInventory.venues.find(v=>v.connection==='mixin');
 const data=applyInventoryAction(initialInventory,{type:'beauty-setup',venueId:venue.id,setup:fixture()});
 const changed=applyInventoryAction(data,{type:'club-settings',venueId:venue.id,name:venue.name,district:venue.district,coordinate:venue.coordinate,sports:venue.sports,amenities:venue.amenities,appearance:{mode:'light',color:'red'},bookingWindowDays:30,contactPhone:'',cancellationPolicy:'',beautyAudiences:['women','men']});
 assert.deepEqual(changed.venues.find(v=>v.id===venue.id).beauty.audiences,['women','men']);
 assert.deepEqual(changed.venues.find(v=>v.id===venue.id).beauty.calendars,data.venues.find(v=>v.id===venue.id).beauty.calendars);
 assert.deepEqual(changed.schedules,data.schedules);
});

test('duplicate weekly programs for the same specialist and service are rejected',()=>{
 const setup=fixture();assert.throws(()=>validateBeautySetup({...setup,calendars:[...setup.calendars,{...setup.calendars[0],id:'calendar-'+randomUUID()}]}));
 const other={...setup.calendars[0],id:'calendar-'+randomUUID(),serviceIds:['color']};
 assert.equal(validateBeautySetup({...setup,calendars:[...setup.calendars,other]}).calendars.length,2);
});
