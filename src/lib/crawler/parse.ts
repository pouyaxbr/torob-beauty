import {load} from 'cheerio';
import {latinDigits} from '../shared/numbers.ts';
import {masterAmenities,businessPhone,sourceAddress,normalizeText} from './normalize.ts';
import {validCoordinate} from '../sport/location.ts';
import type {Seed,SourceOffer} from './types.ts';
const clean=(s:unknown)=>String(s??'').replace(/[\u200c\u200f\u200e]/g,' ').replace(/\s+/g,' ').trim();
export function toman(s:unknown):number|null{const t=latinDigits(clean(s)).replace(/[٬,\s]/g,'').replace(/٫/g,'.'),m=t.match(/\d+(?:\.\d+)?/);if(!m)return null;let n=Number(m[0]);if(/میلیون/.test(t))n*=1000000;else if(/هزار/.test(t))n*=1000;if(/ریال/.test(t))n/=10;return Number.isSafeInteger(n)&&n>0&&n<=100000000?n:null;}
export function flightObjects(html:string):any[]{const $=load(html),result:any[]=[];function walk(v:any,depth=0){if(!v||typeof v!=='object'||depth>60)return;if(!Array.isArray(v))result.push(v);for(const x of Object.values(v))walk(x,depth+1);}
 for(const e of $('script:not([src])').toArray()){const m=$(e).text().match(/^self\.__next_f\.push\((\[[\s\S]*\])\)$/);if(!m)continue;try{const text=JSON.parse(m[1])[1];if(typeof text!=='string')continue;for(const line of text.split('\n')){try{walk(JSON.parse(line.slice(line.indexOf(':')+1)));}catch{}}}catch{}}
 return result;}
const dates=new Map<number,Map<string,string>>();
export function jalaliIso(value:string){const m=latinDigits(value).match(/^(1\d{3})[-/](\d{1,2})[-/](\d{1,2})/);if(!m)return null;const year=Number(m[1]);if(!dates.has(year)){const map=new Map<string,string>(),f=new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn',{year:'numeric',month:'numeric',day:'numeric',timeZone:'Asia/Tehran'});for(let i=0;i<400;i++){const d=new Date(Date.UTC(year+621,2,1+i,12)),p=f.formatToParts(d),get=(type:string)=>p.find(p=>p.type===type)?.value;map.set(`${get('year')}-${Number(get('month'))}-${Number(get('day'))}`,d.toISOString().slice(0,10));}dates.set(year,map);}return dates.get(year)!.get(`${year}-${Number(m[2])}-${Number(m[3])}`)||null;}
function photo(value:unknown,depth=0):string|null{if(depth>2)return null;try{const u=new URL(String(value),'https://aloplay.io');if(u.pathname==='/_next/image'&&u.searchParams.has('url'))return photo(u.searchParams.get('url'),depth+1);return u.protocol==='https:'&&['upload.aloplay.io','static.asansports.com','alo-varzesh.com'].includes(u.hostname)&&!u.username&&!u.password?u.href:null;}catch{return null;}}
export function parseOffer(seed:Seed,html:string,observedAt=new Date().toISOString(),allowOutsideTehran=false):SourceOffer{
 const $=load(html),title=clean($('h1').first().text());if(!title||!(title.includes(seed.sport==='padel'?'پدل':'تنیس')||seed.source==='alo-varzesh'&&clean($('.breadcrumb a[href*="category"]').first().text())===(seed.sport==='padel'?'پدل':'تنیس')))throw Error('Unexpected venue page');
 let details:Partial<SourceOffer>={};
 let address='',coordinate:unknown,surface:string|null=null,indoor:boolean|null=null,amenities:string[]=[],phone:string|null=null,photos:string[]=[],priceFrom:number|null=null,rating:SourceOffer['rating']=null,slots:SourceOffer['slots']=[];
 if(seed.source==='aloplay'){
  const club=flightObjects(html).find(v=>Number.isFinite(v.lat)&&Number.isFinite(v.long)&&v.id===Number(seed.id.split('-').at(-1))&&typeof v.name==='string');if(!club)throw Error('Club data not found');
  address=clean(club.address);coordinate=[club.lat,club.long];priceFrom=toman(club.priceing?.minPrice??club.minPrice);amenities=(club.facilities||[]).map((v:any)=>clean(v.title));if(club.hasLockerroom)amenities.push('رختکن');if(club.hasParking)amenities.push('پارکینگ');if(club.hasShower)amenities.push('دوش');if(club.hasBuffet)amenities.push('کافی شاپ');if(club.hasNightLighting)amenities.push('نور شب');if(club.hasBallBoy)amenities.push('توپ جمع کن');
  if(club.rate>0&&club.rate<=5)rating={value:Math.round(club.rate*10)/10,count:Number.isInteger(club.ratingCount)?club.ratingCount:null};
  photos=$('img[alt$=".webp"],img[alt$=".jpg"]').map((_,e)=>photo($(e).attr('src'))).get().filter(Boolean).slice(0,5) as string[];
 }else if(seed.source==='asansports'){
  let place:any;for(const e of $('script[type="application/ld+json"]').toArray()){try{const v=JSON.parse($(e).text());if(v['@type']==='SportsActivityLocation')place=v;}catch{}}if(!place)throw Error('Structured venue data not found');
  address=clean(place.address?.streetAddress);coordinate=[Number(place.geo?.latitude),Number(place.geo?.longitude)];priceFrom=toman(place.priceRange);phone=typeof place.telephone==='string'?latinDigits(place.telephone).replace(/[^+0-9]/g,''):null;photos=[photo(place.image)].filter(Boolean) as string[];
  if(title.includes('سرپوشیده'))indoor=true;else if(title.includes('روباز'))indoor=false;
  if(place.aggregateRating){const r=place.aggregateRating;if(Number(r.ratingValue)>0&&Number(r.ratingValue)<=5)rating={value:Number(r.ratingValue),count:Number.isInteger(Number(r.ratingCount??r.reviewCount))?Number(r.ratingCount??r.reviewCount):null};}
  const object=flightObjects(html).find(v=>typeof v.title==='string'&&v.latitude&&v.longitude&&v.phone);if(object&&Array.isArray(object.facilities))amenities=object.facilities.map((x:any)=>clean(x.title??x.name)).filter(Boolean);
 }else{
  const link=$('a[href*="balad.ir/#"]').first().attr('href'),m=link?.match(/#\d+\/([0-9.]+)\/([0-9.]+)/);if(m)coordinate=[Number(m[1]),Number(m[2])];
  const meta=$('.product-mete-title').first();
  const ownTitle=meta.length?meta:$('h3').filter((_,e)=>clean($(e).text())===title).first().parent();
  const business=ownTitle.find('a[href*="services?business="]').first();
  const businessId=business.attr('href')?.match(/business=(\d+)/)?.[1];
  const rawAddress=clean(ownTitle.find('p').first().clone().find('a').remove().end().text()) || clean(ownTitle.text().split('مسیریابی')[0]).replace(title,'').trim();
  address=rawAddress.replace(/[-،]\s*$/,'').trim();
  const description=clean($('.read-more-wrap').first().text());
  const attributeLabels=$('.product-feature li,.product-feature-item,.product-meta-feature li').map((_,e)=>clean($(e).text())).get();
  const mastered=masterAmenities(attributeLabels,description);amenities=mastered.amenities;
  phone=businessPhone(ownTitle.find('a[href^="tel:"]').first().attr('href'));
  photos=$('.pro_gallery .product-gallery img').map((_,e)=>photo($(e).attr('src'))).get().filter(Boolean).slice(0,5) as string[];
  priceFrom=toman($('#regular_price').first().text());
  const facts=normalizeText(title+' '+description);
  if(facts.includes('سرپوشیده'))indoor=true;else if(facts.includes('روباز'))indoor=false;
  if(/خاک رس|خاکی/.test(facts))surface='خاک رس';else if(/هارد ?کورت|هارد/.test(facts))surface='هاردکورت';else if(/چمن مصنوعی/.test(facts))surface='چمن مصنوعی';
  const ratingValue=Number(latinDigits(clean($('.product-meta-rating-comment-count').first().text()))),countText=latinDigits(clean($('.product-meta-rating-rating-count').first().text())),reviewCount=/^\d+$/.test(countText)?Number(countText):null;
  if(ratingValue>0&&ratingValue<=5)rating={value:ratingValue,count:reviewCount};
  const reviewTexts=$('#club-feedback .club-feedback-card__comment,#club-feedback .club-feedback-card__text').map((_,e)=>clean($(e).text())).get().filter(Boolean).slice(0,20);
  const reviews=reviewTexts.map(text=>({text:text.replace(/(?:\+98|0)9\d{9}/g,'[شماره حذف شد]').slice(0,2000),rating:null}));
  const calendarDates=new Set<string>();
  // Each cell has its own modal, including unavailable ones. Read the hidden timestamp, never post a form.
  for(const e of $('.day-box').toArray()){
   const target=$(e).attr('href')||$(e).attr('data-bs-target');
   const modal=target&&/^#modal-sorting[\w-]+$/.test(target)?$(target):$(e).parent().children('.modal').first();
   const form=modal.find('form[id^="form-card-"]').first(),schedule=latinDigits(form.find('input[name="product_schedule"]').attr('value')||''),date=jalaliIso(schedule),time=schedule.match(/ (\d{2}:\d{2})$/)?.[1],amount=toman(modal.find('[data-base-price]').first().attr('data-base-price')||modal.find('button[data-price]').first().attr('data-price'));
   if(date)calendarDates.add(date);
   const available=!$(e).hasClass('bg-disabled')&&!!target;
   if(available&&date&&time&&amount)slots.push({date,time,price:amount,duration:null,available:true});
  }
  details={relatedCourts:$('.tt-fields a[href*="/products/"]').map((_,e)=>$(e).attr('href')!).get(),businessId,rawAddress:address,unmappedAmenities:mastered.unmapped,reviews,reviewCount,calendarDates:[...calendarDates].sort(),availabilityStatus:slots.length?'open':calendarDates.size?'no_open_slots':'no_calendar',...(business.text().trim()?{venueName:clean(business.text())}:{})};
 }
 const validSourcePoint=Array.isArray(coordinate)&&coordinate.length===2&&coordinate.every(v=>typeof v==='number'&&Number.isFinite(v))&&coordinate[0]>=24&&coordinate[0]<=40&&coordinate[1]>=44&&coordinate[1]<=64;
 if(!address||!(allowOutsideTehran?validSourcePoint:validCoordinate(coordinate)))throw Error('Verified address or map coordinates missing');
 // A known venue identifier is reviewed; never merge branches solely by similar names.
 const mastered=masterAmenities(amenities);
 address=sourceAddress(address,coordinate as [number,number]);
 return {id:seed.id,source:seed.source,url:seed.url,venueKey:seed.venueKey,venueName:seed.venueName,courtKey:seed.courtKey,courtName:title,sport:seed.sport,address,coordinate:coordinate as [number,number],surface,indoor,amenities:mastered.amenities,phone,photos:[...new Set(photos)],priceFrom,rating,observedAt,slots,...details};
}

export function parseAloServices(input:unknown):NonNullable<SourceOffer['services']>{
 if(!Array.isArray(input))return [];
 return input.flatMap(row=>{if(!row||typeof row!=='object')return [];const {amenities}=masterAmenities([String(row.name||'')]);const name=amenities.find(v=>['اجاره راکت','سبد توپ','توپ جمع کن'].includes(v));const amount=toman(row.price);if(!name||amount===null)return [];return [{name,price:amount,required:row.is_required===true,available:row.availability_count===null||row.availability_count===undefined||Number(row.availability_count)>0}];});
}
