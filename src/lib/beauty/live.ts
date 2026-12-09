import type {DemoInventory} from '../booking/demo-inventory.ts';
import type {BeautyVenue} from './demo.ts';
import {beautySetup,beautyServiceOptions} from './mixin.ts';
import {installmentAvailable} from '../booking/presentation.ts';
import {compactSalonAddress} from './address.ts';
import {hasTorobOffer} from '../booking/discounts.ts';
export function liveBeautyVenues(data:DemoInventory):BeautyVenue[]{
 return data.venues.filter(v=>v.beauty && v.connection==='mixin' && v.published && v.torobStatus==='connected').map(venue=>{
  const setup=beautySetup(venue.beauty),options=beautyServiceOptions(setup.audiences || setup.audience).filter(s=>!s.legacy&&setup.serviceIds.includes(s.id)&&!setup.disabledServiceIds.includes(s.id));
  return {id:venue.id,name:venue.name,district:venue.addressSummary || compactSalonAddress(venue.district),fullAddress:venue.district,coordinate:venue.coordinate,audiences:setup.audiences || [setup.audience],categories:[...new Set(options.map(s=>s.category))].filter(category=>venue.siteSlug!=='demo-winner'||category==='skin'),connection:'mixin',rating:venue.rating,reviews:venue.reviews,amenities:venue.amenities,discount:hasTorobOffer(venue)?venue.torobOffer!.percent:0,installments:installmentAvailable(venue),instagram:venue.instagram || null,live:{inventory:data,venue}};
 });
}
