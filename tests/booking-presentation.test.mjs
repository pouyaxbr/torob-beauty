import {test} from 'node:test';import assert from 'node:assert/strict';
import {bookingPresentation,matchesBookingBenefits,installmentAvailable} from '../src/lib/booking/presentation.ts';
import {offerPrice,offerSubtotal} from '../src/lib/booking/discounts.ts';
import {initialInventory,scheduleKey} from '../src/lib/booking/demo-inventory.ts';
import {applyInventoryAction} from '../src/lib/booking/inventory-actions.ts';
import {todayTehran} from '../src/lib/booking/calendar.ts';
import {randomUUID} from 'node:crypto';
test('Torob entry preserves chosen mode while club color stays red and direct entry keeps club mode',()=>{
 const a={mode:'dark',color:'blue'};
 assert.deepEqual(bookingPresentation(a,'torob','light'),{mode:'light',color:'red'});
 assert.deepEqual(bookingPresentation(a,'torob','dark'),{mode:'dark',color:'red'});
 assert.deepEqual(bookingPresentation(a,null,null),{mode:'dark',color:'blue'});
 assert.deepEqual(bookingPresentation(undefined,null,null),{mode:'light',color:'red'});
 assert.deepEqual(bookingPresentation(undefined,'torob','invalid'),{mode:'light',color:'red'});
});
test('installment badges require gateway evidence for Mixin and explicit evidence for external sites',()=>{
 const venue=initialInventory.venues[0],sample={...venue,connection:'external',installments:true,torobOffer:undefined};
 assert.equal(installmentAvailable(sample),true);
 assert.equal(installmentAvailable({...sample,installments:false}),false);
 assert.equal(installmentAvailable({...sample,connection:'mixin',commerceReadiness:{demo:true,enamadVerified:true,gatewayVerified:true}}),false);
 assert.equal(installmentAvailable({...sample,connection:'mixin',commerceReadiness:{demo:true,enamadVerified:true,gatewayVerified:true,gatewayTypes:['installment']}}),true);
 assert.equal(matchesBookingBenefits(sample,false,true),true);assert.equal(matchesBookingBenefits(sample,true,true),false);
 assert.equal(matchesBookingBenefits({...sample,torobOffer:{percent:10}},true,true),true);
});
test('discounted equipment unit prices sum exactly to server checkout including rounding',()=>{
 const base=initialInventory.venues.find(v=>v.connection==='mixin');
 let venue={...base,published:true,torobStatus:'connected',siteSlug:'rounding-fixture',commerceReadiness:{enamadVerified:true,gatewayVerified:true,demo:true},calendars:[],services:[{id:'racket-test',name:'اجاره راکت',enabled:true,unit:'each',capacity:5,price:103}]};
 let data=applyInventoryAction({...initialInventory,venues:[venue],schedules:{}},{type:'activate-torob-offer',venueId:venue.id,percent:20});venue=data.venues[0];
 const total=offerSubtotal(venue,1001,[{price:103,quantity:2}]);assert.equal(total,offerPrice(venue,1001)+2*offerPrice(venue,103));
 const date=todayTehran(),courtId=venue.courts[0].id,key=scheduleKey(venue.id,date,courtId);
 data={...data,schedules:{[key]:[{time:'20:00',duration:60,price:1001,state:'open',available:true,courtId}]}};
 const next=applyInventoryAction(data,{type:'demo-checkout',venueId:venue.id,date,courtId,time:'20:00',total,extras:[{id:'racket-test',quantity:2}],customer:{firstName:'تست',lastName:'نمونه',phone:'09000000000'},paymentId:randomUUID()});
 const order=next.schedules[key][0];assert.equal(order.payment.received,total);assert.equal(order.price+order.extras[0].price*2-order.discount.amount,total);
});
