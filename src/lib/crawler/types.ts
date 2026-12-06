import type {Sport} from '../sport/catalog.ts';
export type Source='aloplay'|'alo-varzesh'|'asansports';
export type Seed={id:string;source:Source;url:string;venueKey:string;venueName:string;courtKey:string;sport:Sport};
export type SourceReview={text:string;rating:number|null};
export type SourceOffer={id:string;source:Source;url:string;venueKey:string;venueName:string;courtKey:string;courtName:string;sport:Sport;address:string;coordinate:[number,number];surface:string|null;indoor:boolean|null;amenities:string[];phone:string|null;photos:string[];priceFrom:number|null;rating:{value:number;count:number|null}|null;observedAt:string;slots:{date:string;time:string;duration:number|null;price:number;available:boolean}[];
 relatedCourts?:string[];businessId?:string;rawAddress?:string;unmappedAmenities?:string[];reviews?:SourceReview[];reviewCount?:number|null;
 services?:{name:string;price:number;required:boolean;available:boolean}[];
 calendarDates?:string[];availabilityStatus?:'open'|'no_open_slots'|'no_calendar';
};
export const sourceNames:Record<Source,string>={aloplay:'الوپلی','alo-varzesh':'الو ورزش',asansports:'آسان اسپرت'};
export const priceLifetime=26*60*60*1000;
export const availabilityLifetime=30*60*1000;
export function freshAvailability(offer:SourceOffer,now=Date.now()){const age=now-Date.parse(offer.observedAt);return age>=0&&age<availabilityLifetime;}
export function freshOffer(offer:SourceOffer,now=Date.now()){const age=now-Date.parse(offer.observedAt);return age>=0&&age<priceLifetime;}
