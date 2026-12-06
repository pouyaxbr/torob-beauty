import type {Venue,Sport} from '../sport/catalog.ts';
import {suggestRegions} from '../sport/location.ts';
import {freshOffer,freshAvailability,type SourceOffer} from './types.ts';
import {slotHasStarted} from '../sport/club-calendar.ts';
import {minutesOf,type SlotWindow} from '../sport/filters.ts';
export function observedSlots(venue:Venue,sport:Sport,date:string,now=Date.now(),courtId?:string){
 return (venue.external?.offers||[]).filter(o=>o.sport===sport&&freshAvailability(o,now)&&(!courtId||courtId==='source-'+o.venueKey+'-'+o.courtKey)).flatMap(o=>o.slots.filter(s=>s.date===date&&s.available&&!slotHasStarted(s.date,s.time,now)).map(s=>({...s,source:o.source,offerId:o.id,courtName:o.courtName}))).sort((a,b)=>a.time.localeCompare(b.time)||a.price-b.price);
}
export function externalDayQuote(venue:Venue,sport:Sport,date:string,now=Date.now(),window:SlotWindow|null=null,courtIds?:string[]){
 const offers=(venue.external?.offers||[]).filter(o=>o.sport===sport&&(!courtIds||courtIds.includes('source-'+o.venueKey+'-'+o.courtKey)));
 const narrowed={...venue,external:{offers}};
 const slots=observedSlots(narrowed,sport,date,now).filter(s=>!window||minutesOf(s.time)>=window.start&&(s.duration!==null?minutesOf(s.time)+s.duration<=window.end:minutesOf(s.time)<window.end));
 const hasCalendar=offers.some(o=>o.calendarDates?.length);
 return {slots,exact:slots.length>0,price:slots.length?Math.min(...slots.map(s=>s.price)):hasCalendar||window?0:externalStartingPrice(narrowed,sport,now)};
}
export function externalStartingPrice(venue:Venue,sport:Sport,now=Date.now()){
 const prices=venue.external?.offers.filter(o=>o.sport===sport&&freshOffer(o,now)&&o.priceFrom!==null).map(o=>o.priceFrom!)||[];
 return prices.length?Math.min(...prices):0;
}
export function sourceVenues(offers:SourceOffer[]):Venue[]{
 const grouped=new Map<string,SourceOffer[]>();for(const o of offers){const list=grouped.get(o.venueKey)||[];const anchor=list[0];if(anchor&&Math.hypot(anchor.coordinate[0]-o.coordinate[0],anchor.coordinate[1]-o.coordinate[1])>.002)continue;list.push(o);grouped.set(o.venueKey,list);}
 return [...grouped].map(([key,items])=>{const anchor=items[0],rated=items.filter(o=>o.rating?.count).sort((a,b)=>Date.parse(b.observedAt)-Date.parse(a.observedAt))[0],regions=suggestRegions(anchor.coordinate),courts=new Map<string,Venue['courts'][number]>();
 for(const o of items){const id='source-'+key+'-'+o.courtKey,previous=courts.get(id);courts.set(id,{id,name:previous?.name||o.courtName,sport:o.sport,surface:o.surface||previous?.surface||'',indoor:o.indoor??previous?.indoor??false,coverageKnown:o.indoor!==null||!!previous?.coverageKnown,priceAdjustment:0,photos:[...new Set([...(previous?.photos||[]),...o.photos])].slice(0,5)});}
 return {id:'source-'+key,name:anchor.venueName,district:anchor.address,coordinate:anchor.coordinate,region:regions[0],regions,sports:[...new Set(items.map(o=>o.sport))],rating:0,reviews:0,surface:'',indoor:false,amenities:[...new Set(items.flatMap(o=>o.amenities))],rental:items.some(o=>o.amenities.includes('اجاره راکت')),extras:[...new Set(items.flatMap(o=>o.amenities).filter(v=>['اجاره راکت','سبد توپ','توپ جمع کن'].includes(v)))],connection:'external',contactPhone:items.find(o=>o.phone)?.phone||undefined,color:'blue',price:0,courts:[...courts.values()],external:{offers:items,ratingSource:rated?.source}};
 });
}
// Ratings belong to the observed offer/court, never to an unrelated sport at the venue.
export function externalRating(venue:Venue,sport:Sport){return venue.external?.offers.filter(o=>o.sport===sport&&o.rating).sort((a,b)=>(b.rating?.count||0)-(a.rating?.count||0)||Date.parse(b.observedAt)-Date.parse(a.observedAt))[0];}
