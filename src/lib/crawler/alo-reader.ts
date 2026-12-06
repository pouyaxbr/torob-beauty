import {load} from 'cheerio';
import {boundedGet,robotsAllowed} from './runner.ts';
import {parseOffer,parseAloServices} from './parse.ts';
import {seeds} from './sources.ts';
import {masterAmenities,normalizeText} from './normalize.ts';
import type {Seed,SourceOffer} from './types.ts';
const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms));
export function aloProductId(url:string){try{const u=new URL(url);if(u.protocol!=='https:'||u.hostname!=='alo-varzesh.com'||u.username||u.password||u.port)return null;return u.pathname.match(/^\/products\/(\d+)(?:\/|$)/)?.[1]||null;}catch{return null;}}
export function aloSeed(html:string,id:string):Seed{
 const $=load(html),title=normalizeText($('h1').first().text()),categories=normalizeText($('.breadcrumb').text());
 const category=normalizeText($('.breadcrumb a[href*="category"]').first().text());
 const sport=category?(/^پدل(?: ویژه)?$/.test(category)?'padel':/^تنیس(?: ویژه)?$/.test(category)?'tennis':null):title.includes('پدل')?'padel':title.includes('تنیس')?'tennis':null;
 if(!sport||/تنیس روی میز|پینگ پنگ|پیکل/.test(title))throw Error('unsupported_sport');
 const link=$('.product-mete-title a[href*="services?business="]').first(),businessId=link.attr('href')?.match(/business=(\d+)/)?.[1];
 const existing=seeds.find(s=>s.id==='alo-varzesh-'+id);
 return existing||{id:'alo-varzesh-'+id,source:'alo-varzesh',url:`https://alo-varzesh.com/products/${id}/`,venueKey:businessId?'alo-business-'+businessId:'alo-unverified-'+id,venueName:normalizeText(link.text())||title,courtKey:sport+'-'+id,sport};
}
// A read-only client with one shared per-host throttle and robots check. No login, form submission or database writes.
export async function createAloReader(){
 const robots=await boundedGet('https://alo-varzesh.com/robots.txt','alo-varzesh',true);
 if(![200,404].includes(robots.status))throw Error('robots_unavailable');
 let lastRequest=0,paused=false;
 async function get(url:string){if(paused)throw Error('source_cooldown');const u=new URL(url);if(!robotsAllowed(robots.text,u.pathname+u.search)||!robotsAllowed(robots.text,decodeURIComponent(u.pathname+u.search)))throw Error('robots_denied');await wait(Math.max(0,3000-(Date.now()-lastRequest)));lastRequest=Date.now();const response=await boundedGet(url,'alo-varzesh');if(response.status===429){paused=true;throw Error('http_429');}if(response.status!==200)throw Error('http_'+response.status);return response.text;}
 async function inspect(url:string,withServices=true,allowOutsideTehran=false){
  const id=aloProductId(url);if(!id)throw Error('url_not_allowed');
  const html=await get(`https://alo-varzesh.com/products/${id}/`),seed=aloSeed(html,id);
  let offer:SourceOffer;try{offer=parseOffer(seed,html,new Date().toISOString(),allowOutsideTehran);}catch(error){const $=load(html),meta=$('.product-mete-title').first(),business=meta.find('a[href*="services?business="]').first();throw Object.assign(error instanceof Error?error:Error('parse_failed'),{partial:{id:seed.id,url:seed.url,businessId:business.attr('href')?.match(/business=(\d+)/)?.[1]||null,name:normalizeText(business.text())||seed.venueName,courtName:normalizeText($('h1').first().text()),sport:seed.sport,address:normalizeText(meta.find('p').first().clone().find('a').remove().end().text()),coordinate:null,hasPublishedCalendar:$('.day-box').length>0,relatedCourts:$('.tt-fields a[href*="/products/"]').map((_,e)=>$(e).attr('href')!).get()}});}

  const warnings:string[]=[];
  try{if(withServices){offer.services=parseAloServices(JSON.parse(await get(`https://alo-varzesh.com/products/${id}/services`)));offer.amenities=masterAmenities([...offer.amenities,...offer.services.filter(s=>s.available).map(s=>s.name)]).amenities;}}catch(e){if(e instanceof Error&&/429|source_cooldown/.test(e.message))throw e;warnings.push('services_unavailable');}
  const $=load(html);
  const siblings=$('.tt-fields a[href*="/products/"]').map((_,e)=>$(e).attr('href')!).get().filter(u=>/تنیس|پدل/.test(decodeURIComponent(u)));
  offer.relatedCourts=siblings;return {offer,warnings,siblings,seed};
 }
 return {get,inspect};
}
