import type {DemoInventory} from '../sport/demo-inventory.ts';
import type {BeautyVenue} from './demo.ts';
import {beautySetup,beautyServiceOptions} from './mixin.ts';
import {installmentAvailable} from '../sport/club-presentation.ts';
import {hasTorobOffer} from '../sport/discounts.ts';
export function liveBeautyVenues(data:DemoInventory):BeautyVenue[]{
 return data.venues.filter(v=>v.beauty && v.connection==='mixin' && v.published && v.torobStatus==='connected').map(venue=>{
  const setup=beautySetup(venue.beauty),options=beautyServiceOptions(setup.audiences || setup.audience).filter(s=>setup.serviceIds.includes(s.id)&&!setup.disabledServiceIds.includes(s.id));
  const regionLabels={north:'شمال',south:'جنوب',east:'شرق',west:'غرب',center:'مرکز'};
  return {id:venue.id,name:venue.name,district:venue.district,region:regionLabels[venue.region],coordinate:venue.coordinate,audiences:setup.audiences || [setup.audience],categories:[...new Set(options.map(s=>s.category))],connection:'mixin',rating:venue.rating,reviews:venue.reviews,amenities:venue.amenities,discount:hasTorobOffer(venue)?venue.torobOffer!.percent:0,installments:installmentAvailable(venue),instagram:venue.instagram || null,live:{inventory:data,venue}};
 });
}
