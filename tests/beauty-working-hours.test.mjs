import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {initialInventory} from '../src/lib/booking/demo-inventory.ts';
import {applyInventoryAction} from '../src/lib/booking/inventory-actions.ts';
import {rollingCalendarDates} from '../src/lib/booking/calendar.ts';
import {beautyResourceId,beautySlots,beautyPanelData,beautyServiceDuration} from '../src/lib/beauty/appointments.ts';
import {validateBeautySetup,workingCalendars} from '../src/lib/beauty/mixin.ts';
import {venueOrders} from '../src/lib/booking/orders.ts';
import {createInventoryStore} from '../src/lib/server/inventory-store.ts';
import {createDemoPayments} from '../src/lib/server/demo-payment.ts';
function fixture(){
 const staffId='staff-'+randomUUID(),dates=rollingCalendarDates(30);
 const setup={audience:'women',scheduleMode:'working-hours',staff:[{id:staffId,name:'نگار احمدی',active:true}],serviceIds:['haircut','color','gel-polish-hands','gel-polish-feet'],disabledServiceIds:[],offerings:[{staffId,serviceId:'haircut',price:500000,duration:45},{staffId,serviceId:'color',price:1500000,duration:90}],calendars:[{id:'calendar-'+randomUUID(),name:'برنامه نگار',staffIds:[staffId],serviceIds:[],from:dates[0],to:dates.at(-1),rows:[{start:'08:30',end:'12:00',price:0,days:[0,1,2,3,4,5,6]},{start:'13:00',end:'20:00',price:0,days:[0,1,2,3,4,5,6]}]}]};
 const venue={...initialInventory.venues.find(v=>v.connection==='mixin'),published:true,siteSlug:'test-beauty',torobOffer:undefined,discounts:[],commerceReadiness:{enamadVerified:true,gatewayVerified:true,demo:true,gatewayTypes:['cash']},beauty:validateBeautySetup(setup)};
 const data={...initialInventory,venues:[venue],schedules:{}},date=dates[1],hair=beautyResourceId(staffId,'haircut'),color=beautyResourceId(staffId,'color');
 const customer={firstName:'کاربر',lastName:'آزمایشی',phone:'09120000000'};
 const cart={type:'beauty-cart-checkout',venueId:venue.id,items:[{courtId:hair,date,time:'10:00'},{courtId:color,date,time:'10:45'}],total:2000000,visitorId:'demo-athlete',customer,paymentId:randomUUID(),gatewayType:'cash'};
 return {setup,venue,data,date,hair,color,cart,staffId};
}
test('working hours generate service durations and prices, respecting breaks and closing time',()=>{
 const f=fixture(),rows=beautySlots(f.data,f.venue,f.date,f.hair),colors=beautySlots(f.data,f.venue,f.date,f.color);
 assert.equal(rows[0].duration,45);assert.equal(rows[0].price,500000);assert.equal(colors[0].duration,90);assert.equal(colors[0].price,1500000);
 assert.ok(!rows.some(r=>r.time==='11:30'||r.time==='12:00'||r.time==='19:30'));assert.ok(rows.some(r=>r.time==='19:00'));
 const invalid=structuredClone(f.setup);invalid.calendars[0].rows.push({start:'11:00',end:'13:00',days:[0],price:0});assert.throws(()=>validateBeautySetup(invalid),/تداخل/);
 invalid.calendars=f.setup.calendars;invalid.offerings[0].duration=47;assert.throws(()=>validateBeautySetup(invalid),/۵/);
});
test('one reservation blocks partial overlaps in every service, but not the next adjacent appointment',()=>{
 const f=fixture(),next=applyInventoryAction(f.data,{type:'set-slot-state',venueId:f.venue.id,date:f.date,courtId:f.hair,time:'10:00',state:'reserved',source:'phone',customer:f.cart.customer});
 const rows=beautySlots(next,f.venue,f.date,f.color);assert.equal(rows.find(r=>r.time==='09:15').available,false);assert.equal(rows.find(r=>r.time==='10:00').available,false);assert.equal(rows.find(r=>r.time==='10:45'),undefined); // 90 minutes would cross the noon break
 assert.equal(rows.find(r=>r.time==='08:30').available,true);
 const haircut=beautySlots(next,f.venue,f.date,f.hair);assert.equal(haircut.find(r=>r.time==='10:45').available,true);
});
test('cart checkout is atomic and records separate linked orders; invalid totals and overlaps leave no reservations',()=>{
 const f=fixture();f.cart.items[1].time='13:00';
 const next=applyInventoryAction(f.data,f.cart),orders=venueOrders(beautyPanelData(next),f.venue.id);assert.equal(orders.length,2);const hairOrder=orders.find(o=>o.courtId===f.hair);const edited=applyInventoryAction(next,{type:'edit-reservation',venueId:f.venue.id,date:f.date,courtId:f.hair,time:hairOrder.time,target:{date:f.date,courtId:f.hair,time:hairOrder.time},customer:{...f.cart.customer,firstName:'نام تازه'},extras:[],received:hairOrder.payment.received});assert.equal(venueOrders(beautyPanelData(edited),f.venue.id).find(o=>o.courtId===f.hair).bookingGroup,f.cart.paymentId);assert.ok(venueOrders(beautyPanelData(edited),f.venue.id).every(o=>o.customer.firstName==='نام تازه'));assert.equal(orders.reduce((s,o)=>s+o.payment.received,0),2000000);assert.ok(Object.values(next.schedules).flat().filter(s=>s.state==='reserved').every(s=>s.bookingGroup===f.cart.paymentId));
 assert.throws(()=>applyInventoryAction(f.data,{...f.cart,total:1}),/مبلغ/);assert.equal(Object.keys(f.data.schedules).length,0);
 assert.throws(()=>applyInventoryAction(f.data,{...f.cart,items:[f.cart.items[0],{...f.cart.items[1],time:'09:30'}]}));
 assert.throws(()=>applyInventoryAction(f.data,{...f.cart,items:[f.cart.items[0],f.cart.items[0]]}));
 const removed=applyInventoryAction(f.data,{type:'delete-beauty-service',venueId:f.venue.id,serviceId:'color'});assert.ok(!removed.venues[0].beauty.offerings.some(o=>o.serviceId==='color'));
});
test('cart coupon is counted once; retry is idempotent and failed transactions do not partially book',async()=>{
 const db=new PGlite();try{
 const f=fixture();f.cart.items[1].time='13:00';f.venue.discounts=[{id:'coupon',code:'SAVE',type:'percent',value:10,minimum:0,limit:1,expiresOn:null,active:true,used:0}];f.cart.voucher='SAVE';f.cart.total=1800000;
 const store=await createInventoryStore(db);await db.query('update sport_demo_inventory set data=$1::jsonb where id=1',[JSON.stringify(f.data)]);let before=await store.read();
 await assert.rejects(store.mutate({...f.cart,total:1},before.revision,randomUUID()));assert.equal(Object.keys((await store.read()).data.schedules).length,0);
 const requestId=randomUUID(),next=await store.mutate(f.cart,before.revision,requestId);assert.equal(next.data.venues[0].discounts[0].used,1);assert.equal((await store.mutate(f.cart,before.revision,requestId)).revision,next.revision);
 assert.equal(venueOrders(beautyPanelData(next.data),f.venue.id).reduce((s,o)=>s+o.payment.received,0),1800000);
 }finally{await db.close();}
});
test('demo payment callback is visitor-bound, immutable and idempotent',async()=>{
 const db=new PGlite();try{
 let calls=0;const payments=await createDemoPayments(db,async input=>{calls++;return {orderNumber:'MX00000001',orderNumbers:['MX00000001'],total:input.total};});
 const payload={visitorId:'demo-athlete',requestId:randomUUID(),revision:1,total:500000,gatewayType:'cash',items:[{courtId:'sample',date:'2026-12-07',time:'10:00'}]};
 const {token}=await payments.issue(payload,'/sites/beauty/test');await assert.rejects(payments.status(token,'someone-else'));await assert.rejects(payments.issue(payload,'https://evil.test'));
 assert.equal((await payments.status(token,'demo-athlete')).selection.items.length,1);await payments.complete(token,'demo-athlete','success');await payments.complete(token,'demo-athlete','success');await payments.complete(token,'demo-athlete','failure');assert.equal(calls,1);assert.equal((await payments.status(token,'demo-athlete')).status,'success');
 const failed=await payments.issue({...payload,requestId:randomUUID()},'/sites/beauty/test');await payments.complete(failed.token,'demo-athlete','failure');await payments.complete(failed.token,'demo-athlete','success');assert.equal(calls,1);
 const expired=await payments.issue({...payload,requestId:randomUUID()},'/sites/beauty/test');await db.exec("update beauty_payment_intents set expires_at=now()-interval '1 hour' where status='pending'");await assert.rejects(payments.complete(expired.token,'demo-athlete','success'),/مهلت/);
 }finally{await db.close();}
});
test('working-hours conversion preserves legacy reservations and merges working windows deterministically',()=>{
 const f=fixture(),legacy={...f.setup,scheduleMode:undefined,offerings:undefined,calendars:[{...f.setup.calendars[0],serviceIds:['haircut'],rows:[{start:'10:00',end:'11:00',price:450000,days:[0,1,2,3,4,5,6]}]},{...f.setup.calendars[0],id:'calendar-'+randomUUID(),serviceIds:['color'],rows:[{start:'10:30',end:'13:00',price:1500000,days:[0,1,2,3,4,5,6]}]}]};
 assert.deepEqual(workingCalendars(legacy),workingCalendars(legacy));assert.deepEqual(workingCalendars(legacy)[0].rows[0],{start:'10:00',end:'13:00',price:0,days:[0,1,2,3,4,5,6]});
 const data=applyInventoryAction(f.data,{type:'beauty-setup',venueId:f.venue.id,setup:legacy});const booked=applyInventoryAction(data,{type:'set-slot-state',venueId:f.venue.id,date:f.date,courtId:f.hair,time:'10:00',state:'reserved',source:'phone',customer:f.cart.customer});
 const converted=applyInventoryAction(booked,{type:'beauty-setup',venueId:f.venue.id,setup:f.setup});const saved=beautySlots(converted,converted.venues[0],f.date,f.hair).find(r=>r.time==='10:00');assert.equal(saved.price,450000);assert.equal(saved.duration,60);assert.equal(saved.state,'reserved');
 assert.equal(beautySlots(converted,converted.venues[0],f.date,f.hair).find(r=>r.time==='13:00').price,500000);assert.equal(booked.venues[0].beauty.scheduleMode,undefined);
});

test('suggested appointment starts follow service duration, exclude nothing from underlying availability and restart after gaps',async()=>{
 const {suggestedStarts}=await import('../src/lib/beauty/slot-display.ts');
 const candidates=['08:00','08:15','08:30','08:45','09:00','09:15','10:15','10:30'].map(time=>({time,duration:45}));
 assert.deepEqual(suggestedStarts(candidates).map(s=>s.time),['08:00','08:45','10:15']);assert.equal(candidates.length,8);
 assert.deepEqual(suggestedStarts(candidates.map(s=>({...s,duration:90}))).map(s=>s.time),['08:00','10:15']);
});

test('a multi-appointment payment has one public order in owner and customer views; cancelled groups keep history and notes',async()=>{
 const {bookingOrders,filterBookingOrders}=await import('../src/lib/beauty/booking-orders.ts');const {shopperOrders}=await import('../src/lib/server/shopper-account.ts');
 const f=fixture();f.cart.items[1].time='13:00';const booked=applyInventoryAction(f.data,f.cart),items=venueOrders(beautyPanelData(booked),f.venue.id),groups=bookingOrders(items);
 assert.equal(groups.length,1);assert.equal(groups[0].items.length,2);assert.equal(orderTotalForTest(groups[0]),2000000);assert.equal(new Set(items.map(i=>i.bookingOrderNumber)).size,1);assert.equal(groups[0].orderNumber,items[0].bookingOrderNumber);
 assert.equal(filterBookingOrders(groups,{courts:[f.color],sources:[],payments:[],from:'',to:'',extras:[],amount:null}).length,1);
 const customer=shopperOrders(booked,f.venue.id,'demo-athlete');assert.equal(customer.length,1);assert.equal(customer[0].items.length,2);assert.equal(customer[0].total,2000000);assert.equal(shopperOrders(booked,f.venue.id,'another-user').length,0);
 assert.throws(()=>applyInventoryAction(booked,{type:'cancel-booking-order',venueId:f.venue.id,groupId:f.cart.paymentId}),/بازگشت وجه/);
 // Model a returned payment before testing a cancellation; the application cannot fake a gateway refund.
 const refunded={...booked,schedules:Object.fromEntries(Object.entries(booked.schedules).map(([k,rows])=>[k,rows.map(s=>s.state==='reserved'?{...s,payment:{...s.payment,received:0}}:s)]))};
 assert.throws(()=>applyInventoryAction(refunded,{type:'cancel-booking-order',venueId:f.venue.id}),/شناسه سفارش/);
 const cancelled=applyInventoryAction(refunded,{type:'cancel-booking-order',venueId:f.venue.id,groupId:f.cart.paymentId});assert.equal(Object.values(cancelled.schedules).flat().filter(s=>s.state==='reserved').length,0);assert.equal(bookingOrders(venueOrders(beautyPanelData(cancelled),f.venue.id)).length,1);
 const noted=applyInventoryAction(cancelled,{type:'note-booking-order',venueId:f.venue.id,groupId:f.cart.paymentId,note:'هماهنگ شد'});assert.ok(noted.archivedOrders.every(o=>o.internalNote==='هماهنگ شد'));
 function orderTotalForTest(s){return s.price-(s.discount?.amount||0)+(s.extras||[]).reduce((n,e)=>n+e.price*e.quantity,0);}
});

test('HTTP payment callback creates one shopper order with multiple appointment items and one public receipt number',async()=>{
 const {createInventoryService}=await import('../src/lib/server/inventory-service.ts');const db=new PGlite();const key='group-checkout-test-key-32-characters';
 try{const handle=await createInventoryService(db,key),f=fixture();
 await db.query('update sport_demo_inventory set data=$1::jsonb,revision=500 where id=1',[JSON.stringify(f.data)]);
 const call=(path,method='POST',input)=>handle(new Request('http://backend.test'+path,{method,headers:{authorization:'Bearer '+key,'content-type':'application/json'},...(input?{body:JSON.stringify(input)}:{})}));
 const input={visitorId:'demo-athlete',venueId:f.venue.id,revision:500,requestId:randomUUID(),items:[{courtId:f.hair,date:f.date,time:'10:00'},{courtId:f.color,date:f.date,time:'13:00'}],total:2000000,gatewayType:'cash'};
 const issued=await call('/payment-create','POST',input);assert.equal(issued.status,200);const {token}=await issued.json();
 assert.equal((await call('/payment-complete','POST',{visitorId:'demo-athlete',token,outcome:'success'})).status,200);
 const result=await (await call('/payment-status','POST',{visitorId:'demo-athlete',token})).json();assert.equal(result.status,'success');assert.equal(result.result.appointmentCount,2);assert.equal(result.result.orderNumbers.length,1);
 const account=await (await call('/shopper-account?slug=test-beauty&visitorId=demo-athlete','GET')).json();assert.equal(account.orders.length,1);assert.equal(account.orders[0].items.length,2);assert.equal(account.orders[0].orderNumber,result.result.orderNumber);assert.equal(account.orders[0].total,2000000);
 await call('/payment-complete','POST',{visitorId:'demo-athlete',token,outcome:'success'});const after=await (await call('/shopper-account?slug=test-beauty&visitorId=demo-athlete','GET')).json();assert.equal(after.orders.length,1);
 }finally{await db.close();}
});


test('start cadence uses shortest enabled service per specialist, anchored to each window',()=>{
 const f=fixture();
 assert.deepEqual(beautySlots(f.data,f.venue,f.date,f.hair).slice(0,4).map(s=>s.time),['08:30','09:15','10:00','10:45']);
 assert.deepEqual(beautySlots(f.data,f.venue,f.date,f.color).slice(0,3).map(s=>s.time),['08:30','09:15','10:00']);
 const venue={...f.venue,beauty:{...f.venue.beauty,disabledServiceIds:['haircut']}};
 assert.deepEqual(beautySlots({...f.data,venues:[venue]},venue,f.date,f.color).slice(0,3).map(s=>s.time),['08:30','10:00','13:00']);
});
test('time-specific prices use start time and weekday, reject overlapping rules and preserve reservation snapshots',()=>{
 const f=fixture(),setup=structuredClone(f.setup);
 setup.offerings[0].priceRules=[{start:'10:00',end:'11:00',days:[0,1,2,3,4,5,6],price:800000}];
 const venue={...f.venue,beauty:validateBeautySetup(setup)},data={...f.data,venues:[venue]};
 const rows=beautySlots(data,venue,f.date,f.hair);
 assert.equal(rows.find(s=>s.time==='09:15').price,500000);assert.equal(rows.find(s=>s.time==='10:00').price,800000);assert.equal(rows.find(s=>s.time==='10:45').price,800000);assert.equal(rows.find(s=>s.time==='13:00').price,500000);
 const booked=applyInventoryAction(data,{type:'set-slot-state',venueId:venue.id,date:f.date,courtId:f.hair,time:'10:00',state:'reserved',source:'phone',customer:f.cart.customer});
 setup.offerings[0].priceRules[0].price=900000;
 const updated=applyInventoryAction(booked,{type:'beauty-setup',venueId:venue.id,setup});
 assert.equal(beautySlots(updated,updated.venues[0],f.date,f.hair).find(s=>s.time==='10:00').price,800000);
 assert.throws(()=>applyInventoryAction(data,{...f.cart,items:[f.cart.items[0]],total:500000}),/مبلغ/);
 setup.offerings[0].priceRules.push({start:'10:30',end:'12:00',days:[0],price:600000});assert.throws(()=>validateBeautySetup(setup),/تداخل/);
 setup.offerings[0].priceRules=[{start:'10:00',end:'11:00',days:null,price:1}];assert.throws(()=>validateBeautySetup(setup),/روزها/);
});
test('handoff carries multiple validated appointments once and rejects customer time overlaps',async()=>{
 const {createBookingHandoff}=await import('../src/lib/server/booking-handoff.ts');const db=new PGlite();
 try{const handoff=await createBookingHandoff(db),f=fixture();f.venue.torobStatus='connected';
 const items=[{specialist:f.staffId,service:'haircut',date:f.date,time:'10:00'},{specialist:f.staffId,service:'color',date:f.date,time:'13:00'}];
 const token=await handoff.issue(f.data,{visitorId:'demo-athlete',venueId:f.venue.id,selection:{...items[0],items}});
 const consumed=await handoff.consume(token),query=new URL(consumed.path,'http://test').searchParams;
 assert.deepEqual(JSON.parse(query.get('items')),items);assert.equal(query.has('court'),false);assert.equal(await handoff.consume(token),null);
 await assert.rejects(handoff.issue(f.data,{visitorId:'demo-athlete',venueId:f.venue.id,selection:{...items[0],items:[items[0],{...items[1],time:'09:15'}]}}),/تداخل/);
 }finally{await db.close();}
});

test('nail add-ons validate scope and quantity, change price without extending the appointment or blocking adjacent capacity', async () => {
  const {nailAppointmentSlots}=await import('../src/lib/beauty/appointments.ts');
  const f=fixture();
  const hand='gel-manicure',foot='gel-pedicure';
  f.setup.serviceIds=[hand,foot];
  f.setup.offerings=[{staffId:f.staffId,serviceId:hand,price:500000,duration:45},{staffId:f.staffId,serviceId:foot,price:600000,duration:60}];
  f.setup.nailExtras=[
    {serviceId:hand,id:'french',price:25000,minutes:10},
    {serviceId:foot,id:'foot-scrub',price:80000},
    {serviceId:foot,id:'overlay',price:100000},
    {serviceId:foot,id:'reshape',price:50000},
  ];
  const venue={...f.venue,beauty:validateBeautySetup(f.setup)};
  const data={...f.data,venues:[venue]};
  const courtId=beautyResourceId(f.staffId,hand);
  const items=[{courtId,date:f.date,time:'10:00',nailExtras:[{id:'french',quantity:2}]}];
  const {slots}=nailAppointmentSlots(data,venue,f.date,courtId,items[0].nailExtras);
  assert.deepEqual(slots,nailAppointmentSlots(data,venue,f.date,courtId,[]).slots);
  assert.equal(slots.find(s=>s.time==='10:00').duration,45);
  assert.equal(venue.beauty.nailExtras[0].minutes,undefined);
  assert.equal(nailAppointmentSlots(data,venue,f.date,beautyResourceId(f.staffId,foot),[{id:'overlay',quantity:1},{id:'reshape',quantity:1}]).extras.length,2);
  assert.throws(()=>nailAppointmentSlots(data,venue,f.date,courtId,[{id:'foot-scrub',quantity:1}]),/افزودنی/);
  assert.throws(()=>nailAppointmentSlots(data,venue,f.date,courtId,[{id:'french',quantity:11}]),/تعداد/);
  assert.throws(()=>applyInventoryAction(data,{...f.cart,items,total:500000}),/مبلغ/);
  const booked=applyInventoryAction(data,{...f.cart,items,total:550000});
  const order=venueOrders(booked,venue.id)[0];
  assert.equal(order.duration,45);
  assert.equal(order.extras[0].price,25000);
  assert.equal(order.payment.received,550000);
  const adjacent=beautySlots(booked,venue,f.date,beautyResourceId(f.staffId,foot)).find(s=>s.time==='10:45');
  assert.equal(adjacent.available,true);
});

test('custom add-ons belong to their service and the old foot options collapse into one configured price', async () => {
  const {nailOptionsFor,validateNailExtras,quoteNailExtras}=await import('../src/lib/beauty/nail-extras.ts');
  const id='custom-'+randomUUID();
  const config=validateNailExtras([
    {id,serviceId:'haircut',name:'شست‌وشو',price:50000,unit:'session'},
    {id:'foot-scrub',serviceId:'gel-pedicure',price:100000},
    {id:'wet-pedicure',serviceId:'gel-pedicure',price:120000},
  ],['haircut','gel-pedicure']);
  assert.deepEqual(nailOptionsFor(config,'gel-pedicure').map(option=>[option.name,option.price]),[['کف‌سابی و پدیکور خیس',120000]]);
  assert.equal(quoteNailExtras(config,'haircut',[{id,quantity:1}])[0].name,'شست‌وشو');
  assert.throws(()=>quoteNailExtras(config,'gel-pedicure',[{id,quantity:1}]),/افزودنی/);
  assert.throws(()=>quoteNailExtras(config,'haircut',[{id,quantity:2}]),/تعداد/);
});

test('editing a paid appointment preserves its gateway amount and records supplemental collection', () => {
  const f = fixture();
  const extraId = 'custom-' + randomUUID();
  f.venue.beauty.nailExtras = [{id:extraId, serviceId:'haircut', price:120000, name:'شستشو', unit:'session'}];
  f.cart.items[1].time = '13:00';
  const booked = applyInventoryAction(f.data, f.cart);
  const old = venueOrders(booked,f.venue.id).find(order=>order.courtId===f.hair);
  const edit = {
    type:'edit-reservation', venueId:f.venue.id, date:f.date, courtId:f.hair, time:old.time, orderNumber:old.orderNumber,
    target:{date:f.date,courtId:f.hair,time:'08:30'},
    customer:f.cart.customer, extras:[{id:extraId,quantity:1}], received:500000,
  };
  assert.throws(()=>applyInventoryAction(booked,{...edit,received:490000}),/درگاه/);
  const moved = applyInventoryAction(booked,edit);
  const newOrder = venueOrders(moved,f.venue.id).find(order=>order.courtId===f.hair);
  assert.equal(newOrder.time,'08:30');
  assert.equal(newOrder.createdAt,old.createdAt);
  assert.equal(newOrder.bookingGroup,old.bookingGroup);
  assert.equal(newOrder.extras[0].price,120000);
  assert.deepEqual(newOrder.payment.gateway,old.payment.gateway);
  const settled = applyInventoryAction(moved,{...edit,time:'08:30',received:620000});
  const result = venueOrders(settled,f.venue.id).find(order=>order.courtId===f.hair);
  assert.equal(result.payment.gatewayReceived,500000);
  assert.equal(result.payment.received,620000);
});

test('adding and removing an unpaid line preserves the public order and existing gateway payments', () => {
  const f = fixture();
  f.cart.items[1].time = '13:00';
  const booked = applyInventoryAction(f.data,f.cart);
  const old = venueOrders(booked,f.venue.id);
  const append = {
    type:'append-booking-item',venueId:f.venue.id,groupId:f.cart.paymentId,
    target:{date:f.date,courtId:f.hair,time:'08:30'},extras:[],received:0,
  };
  assert.throws(()=>applyInventoryAction(booked,{...append,target:{...append.target,time:'10:00'}}),/آزاد/);
  const expanded = applyInventoryAction(booked,append);
  const added = venueOrders(expanded,f.venue.id).find(item=>item.time==='08:30');
  assert.equal(added.bookingOrderNumber,old[0].bookingOrderNumber);
  assert.equal(added.visitorId,old[0].visitorId);
  assert.equal(added.payment.received,0);
  assert.equal(venueOrders(expanded,f.venue.id).length,3);
  const cancelled=applyInventoryAction(expanded,{type:'update-order',venueId:f.venue.id,date:f.date,
    courtId:f.hair,time:added.time,orderNumber:added.orderNumber,orderStatus:'cancelled'});
  assert.equal(venueOrders(cancelled,f.venue.id).find(item=>item.orderNumber===added.orderNumber).orderStatus,'cancelled');
  assert.equal(venueOrders(cancelled,f.venue.id).filter(item=>item.source==='online').reduce((n,item)=>n+item.payment.received,0),2000000);
});

test('service card duration is stable across selections and includes older weekly schedules', () => {
  const f = fixture();
  f.venue.beauty.staff.push({id:'another-staff', name:'متخصص دوم', active:true});
  f.venue.beauty.offerings.push({staffId:'another-staff',serviceId:'haircut',price:500000,duration:60});
  assert.deepEqual(beautyServiceDuration(f.venue,'haircut'), {duration:45,maxDuration:60});
  assert.deepEqual(beautyServiceDuration(f.venue,'color'), {duration:90,maxDuration:undefined});
  const legacy = {...f.venue,beauty:{...f.venue.beauty,scheduleMode:undefined,
    calendars:f.venue.beauty.calendars.map(c=>({...c,serviceIds:['haircut']}))}};
  assert.deepEqual(beautyServiceDuration(legacy,'haircut'), {duration:210,maxDuration:420});
});

test('40-minute start intervals cannot double-book a 75-minute service',()=>{
 const f=fixture();
 f.setup.offerings=[{staffId:f.staffId,serviceId:'haircut',price:500000,duration:40},{staffId:f.staffId,serviceId:'color',price:1500000,duration:75}];
 const data=applyInventoryAction(f.data,{type:'beauty-setup',venueId:f.venue.id,setup:f.setup});
 const venue=data.venues[0];
 assert.deepEqual(beautySlots(data,venue,f.date,f.color).slice(0,3).map(s=>[s.time,s.duration]),[['08:30',75],['09:10',75],['09:50',75]]);
 const reserved=applyInventoryAction(data,{type:'set-slot-state',venueId:venue.id,date:f.date,courtId:f.color,time:'08:30',state:'reserved',source:'phone',customer:f.cart.customer});
 const slots=beautySlots(reserved,reserved.venues[0],f.date,f.color);
 assert.equal(slots.find(s=>s.time==='09:10').available,false);
 assert.equal(slots.find(s=>s.time==='09:50').available,true);
});
