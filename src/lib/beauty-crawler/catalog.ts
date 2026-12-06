import type {BeautyVenue} from '../beauty/demo.ts';
import type {MergedSalon} from './model.ts';
import {sourceLabels} from './model.ts';
import {mergeSalons} from './normalize.ts';
import {suggestRegions} from '../sport/location.ts';
export function beautySourceVenues(salons:MergedSalon[],now=Date.now()):BeautyVenue[]{return salons.filter(s=>s.publishable&&mergeSalons([s])[0].publishable&&!s.warnings.some(w=>['demo_listing','medical_provider_out_of_scope','source_unavailable'].includes(w))&&now-Date.parse(s.evidence.observedAt)<7*24*3600000).map(s=>{
 const region=s.coordinate&&s.coordinatePrecision==='point'?suggestRegions(s.coordinate)[0]:null,regions={north:'شمال',south:'جنوب',east:'شرق',west:'غرب',center:'مرکز'};
 return {id:'source-'+s.id,name:s.name,district:s.shortAddress||s.address||'تهران',region:region?regions[region]:'',coordinate:s.coordinatePrecision==='point'?s.coordinate:null,audiences:s.audiences,categories:s.categories,connection:s.bookingUrl?'external':'contact',rating:s.rating?.value||0,reviews:s.rating?.count||0,amenities:s.amenities,discount:0,installments:false,instagram:s.instagram,source:{id:s.id,url:s.evidence.url,label:sourceLabels[s.evidence.source],observedAt:s.evidence.observedAt,phone:s.phone,bookingUrl:s.bookingUrl,services:s.services.map(v=>({...v,price:now-Date.parse(v.evidence.observedAt)<24*3600000?v.price:null})),attribution:s.attribution}};
 });}
