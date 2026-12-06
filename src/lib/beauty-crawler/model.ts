import type {Audience,BeautyCategory} from '../beauty/catalog.ts';
export type BeautySource='freshu'|'behtarino'|'maahsho'|'zibato';
export type Evidence={source:BeautySource;url:string;observedAt:string};
export type ObservedService={name:string;serviceId:string|null;category:BeautyCategory|null;price:number|null;priceKind:'fixed'|'from'|'unknown';currency:'IRT'|null;durationMinutes:number|null;evidence:Evidence};
export type SalonObservation={id:string;name:string;audiences:Audience[];categories:BeautyCategory[];city:string|null;address:string|null;shortAddress:string|null;coordinate:[number,number]|null;coordinatePrecision:'point'|'area'|null;phone:string|null;instagram:string|null;amenities:string[];unmappedAmenities:string[];rating:{value:number;count:number|null}|null;services:ObservedService[];bookingUrl:string|null;appointments:null;evidence:Evidence;fieldEvidence:Record<string,Evidence>;warnings:string[];attribution:string|null};
export type MergedSalon=SalonObservation&{observations:Evidence[];qualityScore:number;publishable:boolean};
export type CrawlReport={version:1;startedAt:string;completedAt:string;discovered:number;observations:SalonObservation[];salons:MergedSalon[];results:{url:string;source:BeautySource;status:'ok'|'blocked'|'error'|'gone';code:string}[]};
export const sourceLabels:Record<BeautySource,string>={freshu:'فرش‌یو',behtarino:'بهترینو',maahsho:'ماهشو',zibato:'زیباتو آنلاین'};
