import { validCoordinate } from "../booking/location.ts";
import {load,type CheerioAPI} from 'cheerio';
import {createHash} from 'node:crypto';
import {normalized,canonicalSalonName,shortSalonAddress,telephone,mapService,categoryHints,masterAmenities,money} from './normalize.ts';
import type {BeautySource,Evidence,SalonObservation,ObservedService} from './model.ts';
const array=(value:any):any[]=>Array.isArray(value)?value:value?[value]:[];
function schemas($:CheerioAPI){const result:any[]=[];function walk(value:any){if(!value||typeof value!=='object')return;if(Array.isArray(value)){value.forEach(walk);return;}result.push(value);if(value['@graph'])walk(value['@graph']);}for(const el of $('script[type="application/ld+json"]').toArray())try{walk(JSON.parse($(el).text()));}catch{}return result;}
const business=(d:any)=>array(d['@type']).some(t=>['BeautySalon','HairSalon','LocalBusiness','HealthAndBeautyBusiness'].includes(t));
function offers(businessSchema: any): Omit<ObservedService, "serviceId" | "category" | "evidence">[] {
 const catalog = [
  ...array(businessSchema.makesOffer?.itemListElement),
  ...array(businessSchema.hasOfferCatalog?.itemListElement),
  ...array(businessSchema.makesOffer).filter(offer => offer?.itemOffered),
 ];
 return catalog.flatMap(offer => {
  const item = offer?.itemOffered || offer;
  if (array(item?.["@type"]).includes("Product")) return [];
  const name = normalized(item?.name);
  if (!name) return [];
  const price = money(offer.price ?? offer.priceSpecification?.minPrice ?? offer.lowPrice ?? item.offers?.price,
   offer.priceCurrency ?? offer.priceSpecification?.priceCurrency ?? item.offers?.priceCurrency);
  const duration = /^PT(\d+)M$/.exec(item.duration || "");
  return [{
   name,
   price,
   priceKind: price === null ? "unknown" : offer.priceSpecification?.minPrice !== undefined || offer.lowPrice !== undefined ? "from" : "fixed",
   currency: price === null ? null : "IRT",
   durationMinutes: duration ? Number(duration[1]) : null,
  }];
 });
}
export function structuredSalonDetails($: CheerioAPI) {
 const records = schemas($).filter(business);
 const salon = records.length === 1 ? records[0] : undefined;
 const coordinate = [Number(salon?.geo?.latitude), Number(salon?.geo?.longitude)];
 const address = normalized(typeof salon?.address === "string" ? salon.address : salon?.address?.streetAddress);
 return {
  address: address && !/^تهران(?:[،,]\s*تهران)*$/.test(address) ? address : undefined,
  coordinate: validCoordinate(coordinate) ? coordinate : undefined,
  phone: telephone(salon?.telephone) || undefined,
  amenities: array(salon?.amenityFeature).filter(feature => feature?.value !== false)
    .map(feature => normalized(feature?.name)).filter(Boolean),
 };
}
export function structuredSalonOffers($: CheerioAPI) {
 return schemas($).filter(business).flatMap(offers);
}
function links($:CheerioAPI,selector:string){return $(selector).map((i,e)=>$(e).attr('href')||'').get();}
export function sourceId(source:BeautySource,url:string){const u=new URL(url);let path=decodeURIComponent(u.pathname);if(source==='behtarino')path=path.split('~')[0];return source+'-'+createHash('sha256').update(path.replace(/\/$/,'')).digest('hex').slice(0,16);}
function convert(source:BeautySource,url:string,d:any,$:CheerioAPI,observedAt:string,context:{audience?:'women'|'men';category?:string}={}):SalonObservation|null{
 const name=canonicalSalonName(d.name);if(!name)return null;const evidence:Evidence={source,url,observedAt};
 const primaryGender=source==='zibato'?$('.hx-tag').text():'';
 const nameEvidence=[name,primaryGender,d.description,...array(d.knowsAbout),context.category||'',source==='freshu'?decodeURIComponent(new URL(url).pathname):''].join(' ');
 const audiences:('women'|'men')[]=[];if(context.audience)audiences.push(context.audience);if(/بانوان|زنانه|woman|women|\/barber\//i.test(nameEvidence))audiences.push(/\/barber\//.test(nameEvidence)?'men':'women');if(/آقایان|مردانه|مردونه|mens|men's|barber/i.test(nameEvidence))audiences.push('men');
 const observed:ObservedService[]=offers(d).map(offer=>({...offer,...mapService(offer.name),evidence}));
 const categoryText=[nameEvidence,...observed.map(s=>s.name)].join(' ');let categories=categoryHints(categoryText);if(context.category&&['hair','nails','makeup','lashes','skin'].includes(context.category))categories=[...new Set([...categories,context.category as typeof categories[number]])];
 const address=normalized(typeof d.address==='string'?d.address:d.address?.streetAddress)||null,locality=normalized(d.address?.addressLocality),region=normalized(d.address?.addressRegion);const city=locality==='تهران'||/،\s*تهران$/.test(normalized(d.areaServed?.name))?'تهران':locality||null;
 const lat=Number(d.geo?.latitude),lon=Number(d.geo?.longitude),coordinate: [number,number]|null=d.geo&&Number.isFinite(lat)&&Number.isFinite(lon)&&lat>=24&&lat<=40&&lon>=44&&lon<=64?[lat,lon]:null;
 const phone=telephone(d.telephone||d.contactPoint?.telephone);
 const neighborhood=locality&&locality!==city?locality:null;const shortAddress=shortSalonAddress(city,neighborhood,address);
 const permittedInstagram=array(d.sameAs).find(h=>{try{const u=new URL(h);return u.protocol==='https:'&&['instagram.com','www.instagram.com'].includes(u.hostname)&&/^\/[a-zA-Z0-9_.]+\/?$/.test(u.pathname);}catch{return false;}})||null;
 const amenityValues=array(d.amenityFeature).filter(f=>f.value!==false).map(f=>normalized(f.name)),amenities=masterAmenities(amenityValues);
 const ratingValue=Number(d.aggregateRating?.ratingValue),ratingCount=Number(d.aggregateRating?.reviewCount??d.aggregateRating?.ratingCount);const rating=d.aggregateRating&&ratingValue>0&&ratingValue<=5?{value:ratingValue,count:Number.isSafeInteger(ratingCount)&&ratingCount>=0?ratingCount:null}:null;
 const booking=source==='zibato'?links($,'a[href]').find(h=>/^\/s\/[^/]+\/book\/$/.test(h)):undefined;
 const precision=coordinate?(source==='maahsho'?'area':'point'):null;
 const warnings:string[]=[];if(!phone)warnings.push('phone_missing_or_masked');if(!coordinate)warnings.push('coordinate_missing');if(!audiences.length)warnings.push('audience_unknown');if(!categories.length)warnings.push('category_unknown');if(observed.some(s=>!s.serviceId))warnings.push('unmapped_services');if(/کلینیک|مطب|پزشک/.test(name)&&!observed.some(s=>s.serviceId))warnings.push('medical_provider_out_of_scope');if(/تستی|آزمایشی|نمونه نمایشی|demo salon/i.test(name+' '+(d.description||'')))warnings.push('demo_listing');
 for(const offer of observed){if(source==='zibato'){const card=$('.mn-i').filter((_,el)=>normalized($(el).find('.mn-row>b').text())===offer.name).first();const duration=normalized(card.find('.mn-b>small').text()).match(/(\d+)\s*دقیقه/);if(duration&&Number(duration[1])>0&&Number(duration[1])<=720)offer.durationMinutes=Number(duration[1]);}}
 const row:SalonObservation={id:sourceId(source,url),name,audiences:[...new Set(audiences)],categories,city,address,shortAddress,coordinate,coordinatePrecision:precision,phone,instagram:permittedInstagram, ...amenities,rating,services:observed,bookingUrl:booking?new URL(booking,url).href:null,appointments:null,evidence,fieldEvidence:{},warnings,attribution:source==='freshu'&&/dir_osm_/.test(url)?'OpenStreetMap contributors via FreshU; ODbL':null};
 for(const key of ['name','audiences','categories','city','address','coordinate','phone','instagram','amenities','rating','services','bookingUrl'] as const)if(row[key]!==null&&(!Array.isArray(row[key])||(row[key] as any[]).length))row.fieldEvidence[key]=evidence;
 return row;
}
export function parseProfile(source:BeautySource,url:string,html:string,observedAt=new Date().toISOString(),context:{audience?:'women'|'men';category?:string}={}){const $=load(html),d=schemas($).find(business);if(!d)throw Error('business_schema_missing');const row=convert(source,url,d,$,observedAt,context);if(!row)throw Error('name_missing');return row;}
export function discoverProfiles(source:BeautySource,url:string,html:string){const $=load(html);const entries:{url:string;audience?:'women'|'men';category?:string}[]=[];for(const raw of links($,'a[href]'))try{const target=new URL(raw,url);if(target.origin!==new URL(url).origin)continue;const path=decodeURIComponent(target.pathname);if(source==='freshu'&&/^\/salons\/(hair|barber|nails|brows|skin|makeup)\/tehran\/[^/]+/.test(path)){const category=path.split('/')[2];entries.push({url:target.href,category:({barber:'hair',brows:'lashes'} as Record<string,string>)[category]||category,...(category==='barber'?{audience:'men' as const}:{})});}if(source==='behtarino'&&/^\/p\/[^/]+/.test(path))entries.push({url:target.href,audience:/آرایشگاه-مردانه/.test(decodeURIComponent(url))?'men':'women'});if(source==='maahsho'&&/^\/place\/[^/]+\/$/.test(path))entries.push({url:target.href,...(/lounge/.test(url)?{audience:'women' as const}:{})});if(source==='zibato'&&/^\/s\/[^/]+\/$/.test(path))entries.push({url:target.href});}catch{}return [...new Map(entries.map(e=>[sourceId(source,e.url),e])).values()];}
export function parseListing(source:BeautySource,url:string,html:string,observedAt=new Date().toISOString()):SalonObservation[]{const $=load(html);if(source!=='behtarino')return[];return schemas($).flatMap(d=>array(d.mainEntity?.itemListElement)).map(item=>{const d=item.item;return d&&business(d)&&d.url&&new URL(d.url,url).origin===new URL(url).origin?convert(source,new URL(d.url,url).href,d,$,observedAt,{audience:/آرایشگاه-مردانه/.test(decodeURIComponent(url))?'men':'women'}):null;}).filter((o):o is SalonObservation=>!!o);}
