import fs from 'node:fs';
import {load} from 'cheerio';
import {createAloReader,aloProductId} from '../src/lib/crawler/alo-reader.ts';
import {normalizeText} from '../src/lib/crawler/normalize.ts';
const dir='work/crawler-v2';fs.mkdirSync(dir,{recursive:true});
const reader=await createAloReader(),savedQueue=fs.existsSync(`${dir}/audit-queue.json`)?JSON.parse(fs.readFileSync(`${dir}/audit-queue.json`)):null,queue=new Map(savedQueue||[]),listingPages=fs.existsSync(`${dir}/audit-listing-pages.json`)?JSON.parse(fs.readFileSync(`${dir}/audit-listing-pages.json`)):[],failures=[];
// Both ordinary and special tennis/padel categories are visible in the site's own filters.
const scanListing=listingPages.length===0;
for(let page=1;scanListing&&page<=50;page++){
 const u=new URL('https://alo-varzesh.com/services');[207,284,194,285].forEach((id,i)=>u.searchParams.set(`category[${i}]`,id));u.searchParams.set('page',page);
 const raw=await reader.get(u.href);let html,hasMore;
 try{const j=JSON.parse(raw);html=j.html;hasMore=j.hasMore;}catch{html=raw;}
 const $=load(html||''),rows=$('#product-data a[href*="/products/"], [data-product-id] a[href*="/products/"]');let added=0;
 for(const e of rows.toArray()){const url=$(e).attr('href'),id=aloProductId(url);if(!id||queue.has(id))continue;const name=normalizeText($(e).find('h3,h4,h5').first().text());if(/پینگ|روی میز|پیکل/.test(name))continue;queue.set(id,url);added++;}
 listingPages.push({url:u.href,added,hasMore:hasMore??null});console.error('listing',page,'new courts',added);
 if(hasMore===false||hasMore===0||!rows.length)break;
 if(page===50)failures.push({stage:'listing',error:'page_limit'});
}
fs.writeFileSync(`${dir}/audit-listing-pages.json`,JSON.stringify(listingPages,null,2));
fs.writeFileSync(`${dir}/audit-queue.json`,JSON.stringify([...queue]));
const offers=[],seen=new Set();
for(const [id,url]of queue){if(seen.has(id))continue;seen.add(id);
 try{const cached=`${dir}/offer-${id}.json`;const previous=fs.existsSync(cached)?JSON.parse(fs.readFileSync(cached)):null;const value=previous?.relatedCourts?{offer:previous,siblings:previous.relatedCourts}:await reader.inspect(url,!previous,true);if(previous?.services)value.offer.services=previous.services;offers.push(value.offer);fs.writeFileSync(`${dir}/offer-${id}.json`,JSON.stringify(value.offer,null,2));for(const sibling of value.siblings){const other=aloProductId(sibling);if(other&&!queue.has(other))queue.set(other,sibling);}fs.writeFileSync(`${dir}/audit-queue.json`,JSON.stringify([...queue]));console.error('court',id,value.offer.venueName,value.offer.sport,value.offer.slots.length,'open');}
 catch(e){failures.push({id,url,error:e.message});if(e.partial){fs.writeFileSync(`${dir}/partial-${id}.json`,JSON.stringify(e.partial,null,2));for(const sibling of e.partial.relatedCourts){const other=aloProductId(sibling);if(other&&!queue.has(other))queue.set(other,sibling);}fs.writeFileSync(`${dir}/audit-queue.json`,JSON.stringify([...queue]));}console.error('court',id,'failed',e.message);if(/429|source_cooldown/.test(e.message))break;}
 // Guard against an unexpected expanding graph. The report records that coverage stopped.
 if(seen.size>=250){failures.push({stage:'detail',error:'court_limit'});break;}
}
const clubs=new Map();
for(const o of offers){const key=o.businessId||o.venueKey;const list=clubs.get(key)||[];list.push(o);clubs.set(key,list);}
const report={generatedAt:new Date().toISOString(),scope:'Public tennis and padel categories and their linked sibling courts. Not unpublished or login-only records.',listingPages,failures,unresolvedCourts:fs.readdirSync(dir).filter(v=>/^partial-/.test(v)).map(v=>JSON.parse(fs.readFileSync(`${dir}/${v}`))).filter(v=>!offers.some(o=>o.id===v.id)),discoveredCourts:queue.size,inspectedCourts:offers.length,complete:failures.length===0&&seen.size===queue.size,clubs:[...clubs].map(([businessId,courts])=>({businessId,name:courts[0].venueName,sports:[...new Set(courts.map(c=>c.sport))],address:courts[0].address,coordinate:courts[0].coordinate,phone:courts.find(c=>c.phone)?.phone||null,amenities:[...new Set(courts.flatMap(c=>c.amenities))],openSlots:courts.reduce((n,c)=>n+c.slots.length,0),rating:courts.find(c=>c.rating)?.rating||null,reviews:courts.flatMap(c=>c.reviews||[]),courts})).sort((a,b)=>Number(b.openSlots>0)-Number(a.openSlots>0)||Number(!!b.rating)-Number(!!a.rating)||b.courts.length-a.courts.length||a.name.localeCompare(b.name,'fa'))};
fs.writeFileSync(`${dir}/alo-audit.json`,JSON.stringify(report,null,2));
console.log(JSON.stringify({clubs:report.clubs.length,courts:offers.length,clubsWithOpenSlots:report.clubs.filter(c=>c.openSlots>0).length,failures:failures.length,output:`${dir}/alo-audit.json`}));
