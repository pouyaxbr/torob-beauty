import {test} from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import {parseOffer,toman,jalaliIso} from '../src/lib/crawler/parse.ts';
import {seeds,permittedUrl} from '../src/lib/crawler/sources.ts';
import {robotsAllowed,crawlSources} from '../src/lib/crawler/runner.ts';
import {sourceVenues,externalStartingPrice,externalRating} from '../src/lib/crawler/catalog.ts';
import {createExternalCatalog} from '../src/lib/server/external-catalog.ts';
import {publicManagedSlots,initialInventory} from '../src/lib/sport/demo-inventory.ts';
import {matchingCourts} from '../src/lib/sport/filters.ts';
const observed=new Date().toISOString(),asSeed=seeds.find(s=>s.id==='asansports-djgwwd'),avSeed=seeds.find(s=>s.id==='alo-varzesh-3455');
function asHtml(){return `<h1>زمین تنیس سرپوشیده تنیس پلاز</h1><script type="application/ld+json">${JSON.stringify({'@type':'SportsActivityLocation',name:'تنیس پلاز',geo:{latitude:35.808737,longitude:51.38831},address:{streetAddress:'تهران، ولنجک، باشگاه تنیس پلاز'},priceRange:'۲٬۳۰۰٬۰۰۰ تومان',telephone:'09000000000',image:'https://static.asansports.com/club.png'})}</script>`;}
function avHtml(){return `<h1>زمین 1 تنیس پلاز</h1><div><h3>زمین 1 تنیس پلاز</h3>تهران - ولنجک<a href="https://balad.ir/#15/35.80866/51.38844">مسیریابی</a></div><span id="regular_price">2,300,000</span><div class="day-box" href="#modal-sorting1"></div><div class="day-box bg-disabled" href="#modal-sorting2"></div><div id="modal-sorting1"><form id="form-card-1"><input name="product_schedule" value="۱۴۰۵-۰۹-۱۲ ۲۰:۰۰"/></form><div data-base-price="2300000"></div></div><div id="modal-sorting2"><form id="form-card-2"><input name="product_schedule" value="1405-09-12 21:00"/></form><div data-base-price="2300000"></div></div>`;}
test('source parsers preserve currency, dates and unknown duration instead of inventing slots',()=>{
 assert.equal(toman('۲٫۳ میلیون تومان'),2300000);assert.equal(toman('۲۳٬۰۰۰٬۰۰۰ ریال'),2300000);assert.equal(toman('قیمت با تماس'),null);assert.equal(toman('0'),null);
 assert.equal(jalaliIso('۱۴۰۵-۰۹-۱۲ ۲۰:۰۰'),'2026-12-03');assert.equal(jalaliIso('1403-12-30'),'2025-03-20');assert.equal(jalaliIso('1405-13-35'),null);
 const as=parseOffer(asSeed,asHtml(),observed),av=parseOffer(avSeed,avHtml(),observed);
 assert.equal(as.indoor,true);assert.equal(as.priceFrom,2300000);assert.equal(as.slots.length,0);assert.equal(as.surface,null);
 assert.equal(av.slots.length,1);assert.deepEqual(av.slots[0],{date:'2026-12-03',time:'20:00',price:2300000,duration:null,available:true});
 assert.throws(()=>parseOffer(asSeed,'<h1>تنیس</h1>'));
});
test('Aloplay reads the club object, not platform contact details, news prices or comments',()=>{
 const seed=seeds.find(s=>s.id==='aloplay-133'),club={id:133,name:'آکادمی تنیس توچال',lat:35.8175,long:51.4072,address:'تهران، ولنجک',minPrice:1300000,rate:4.2,ratingCount:12,hasParking:true,facilities:[]};
 const flight='5:'+JSON.stringify(['$','section',null,{club,comments:[{phone:'private-user',name:'private-user'}],news:{price:750000}}])+'\n';
 const html=`<h1>آکادمی تنیس توچال</h1><script type="application/ld+json">{"@type":"Organization","telephone":"platform-support"}</script><script>self.__next_f.push(${JSON.stringify([1,flight])})</script>`;
 const result=parseOffer(seed,html,observed);assert.equal(result.priceFrom,1300000);assert.equal(result.phone,null);assert.equal(JSON.stringify(result).includes('private-user'),false);assert.deepEqual(result.rating,{value:4.2,count:12});assert.equal(result.slots.length,0);
});
test('source allowlist and robots rules reject private destinations, unsafe redirects and forbidden paths',()=>{
 assert.equal(permittedUrl('https://127.0.0.1/products/3455/','alo-varzesh'),false);assert.equal(permittedUrl('https://alo-varzesh.com@evil.test/products/3455/','alo-varzesh'),false);assert.equal(permittedUrl('https://alo-varzesh.com/checkout','alo-varzesh'),false);assert.equal(permittedUrl(avSeed.url,'alo-varzesh'),true);
 assert.equal(robotsAllowed('User-agent: *\nDisallow: /products\nAllow: /products/3455/','/products/3455/'),true);
 assert.equal(robotsAllowed('User-agent: *\nDisallow: /products','/products/3455/'),false);
 assert.equal(robotsAllowed('User-agent: TorobSportDemoBot\nDisallow: /\nUser-agent: *\nAllow: /','/products/3455/'),false);
 assert.equal(robotsAllowed('User-agent: *\nDisallow: /*?filter=','/services?filter=1'),false);
});
test('crawler stops for denied robots and defers a long retry rather than bypassing limits',async()=>{
 const requests=[];const denied=await crawlSources([avSeed],async(url)=>{requests.push(url);return {status:200,text:'User-agent: *\nDisallow: /products',retryAfter:null};});assert.equal(requests.length,1);assert.equal(denied[0].status,'blocked');
 let calls=0;const throttled=await crawlSources([avSeed],async url=>{calls++;return url.endsWith('robots.txt')?{status:200,text:'User-agent: *\nAllow: /',retryAfter:null}:{status:429,text:'',retryAfter:'120'};});assert.equal(calls,2);assert.equal(throttled[0].code,'retry_deferred');
});
test('deduplication merges reviewed venue/court identities, keeps source quotes separate and never synthesizes free slots',()=>{
 const as=parseOffer(asSeed,asHtml(),observed),av=parseOffer(avSeed,avHtml(),observed),venues=sourceVenues([as,av]);assert.equal(venues.length,1);assert.equal(venues[0].courts.length,1);assert.equal(venues[0].external.offers.length,2);assert.equal(venues[0].courts[0].indoor,true);
 assert.equal(publicManagedSlots(initialInventory,venues[0],'2026-12-03','tennis',venues[0].courts[0].id).length,0);
 assert.equal(externalStartingPrice(venues[0],'tennis'),2300000);assert.equal(externalStartingPrice(venues[0],'padel'),0);assert.equal(externalStartingPrice(venues[0],'tennis',Date.parse(observed)+27*3600000),0);
 const unknown=sourceVenues([av])[0];assert.equal(matchingCourts(unknown,'tennis',[],['outdoor']).length,0);
 const distant={...as,id:'asansports-other',coordinate:[35.6,51.3]};assert.equal(sourceVenues([av,distant])[0].external.offers.length,1);
});
test('failed refresh preserves the last good offer, removal hides it and click retries count once',async()=>{
 const db=new PGlite();try{const catalog=await createExternalCatalog(db),offer=parseOffer(asSeed,asHtml(),observed),snapshot={revision:7,data:initialInventory};
 await catalog.save([{id:offer.id,source:offer.source,status:'ok',code:'ok',offer}]);await catalog.save([{id:offer.id,source:offer.source,status:'error',code:'parse_failed'}]);
 const merged=await catalog.enrich(snapshot);assert.equal(merged.revision,7);assert.equal(merged.data.venues.length,initialInventory.venues.length+1);assert.equal(initialInventory.venues.some(v=>v.external),false);
 const requestId=randomUUID();assert.equal(await catalog.click({offerId:offer.id,requestId}),true);assert.equal(await catalog.click({offerId:offer.id,requestId}),true);assert.equal((await db.query('select count(*)::int n from sport_source_clicks')).rows[0].n,1);assert.equal(await catalog.click({offerId:'https://evil.test',requestId:randomUUID()}),false);
 await catalog.save([{id:offer.id,source:offer.source,status:'gone',code:'http_404'}]);assert.equal((await catalog.enrich(snapshot)).data.venues.length,initialInventory.venues.length);
 await catalog.save([{id:offer.id,source:offer.source,status:'error',code:'fetch_failed'}]);assert.equal((await catalog.enrich(snapshot)).data.venues.length,initialInventory.venues.length);
 await catalog.save([{id:offer.id,source:offer.source,status:'ok',code:'ok',offer}]);assert.equal((await catalog.enrich(snapshot)).data.venues.length,initialInventory.venues.length+1);
 }finally{await db.close();}
});

test('a padel court rating never becomes the tennis rating for the same venue',()=>{const tennis=parseOffer(asSeed,asHtml(),observed),padel={...tennis,id:'asansports-padel',sport:'padel',courtKey:'padel-1',rating:{value:5,count:3}};const venue=sourceVenues([tennis,padel])[0];assert.equal(externalRating(venue,'tennis'),undefined);assert.equal(externalRating(venue,'padel').rating.value,5);assert.equal(venue.rating,0);});

// A source's vocabulary must not grow the product's facility list.
test('master data normalizes labels, rejects unknown facilities and avoids negative claims',async()=>{
 const {masterAmenities,businessPhone,sourceAddress}=await import('../src/lib/crawler/normalize.ts');
 assert.deepEqual(masterAmenities(['رخت کن','بوفه','کافه','Wifi','جایزه ویژه']).amenities,['رختکن','کافی شاپ','وای فای']);
 assert.deepEqual(masterAmenities([], 'پارکینگ ندارد، امکان اجاره راکت و سبد توپ فراهم است').amenities,['اجاره راکت','سبد توپ']);
 assert.equal(businessPhone('+98 912 000 0000'),'09120000000');assert.equal(businessPhone('021123'),null);
 assert.match(sourceAddress('تهران - ولنجک - خیابان سیزدهم',[35.80866,51.38844]),/^تهران، محدوده .+، خیابان سیزدهم$/);
});
test('external day quotes match the selected date and never present old or past capacity as current',async()=>{
 const {externalDayQuote,observedSlots}=await import('../src/lib/crawler/catalog.ts');
 const now=Date.parse('2026-12-03T08:00:00Z'),offer={...parseOffer(avSeed,avHtml(),new Date(now).toISOString()),calendarDates:['2026-12-03','2026-12-04'],slots:[{date:'2026-12-03',time:'13:00',price:2300000,duration:null,available:true},{date:'2026-12-04',time:'13:00',price:800000,duration:60,available:true},{date:'2026-12-03',time:'09:00',price:100000,duration:null,available:true}]};
 const venue=sourceVenues([offer])[0];assert.equal(externalDayQuote(venue,'tennis','2026-12-03',now).price,2300000);assert.equal(externalDayQuote(venue,'tennis','2026-12-04',now).price,800000);assert.equal(externalDayQuote(venue,'tennis','2026-12-05',now).price,0);assert.equal(observedSlots(venue,'tennis','2026-12-03',now).length,1);assert.equal(externalDayQuote(venue,'tennis','2026-12-03',now+31*60000).price,0);assert.equal(externalDayQuote(venue,'tennis','2026-12-03',now,{start:900,end:1000}).price,0);
});
test('Alo parser reads only this court gallery, business identity and mapped services',async()=>{
 const {parseAloServices}=await import('../src/lib/crawler/parse.ts');
 const html=avHtml()+`<div class="product-mete-title"><h3>زمین 1 تنیس پلاز</h3><p>تهران - ولنجک - <a href="https://alo-varzesh.com/services?business=2658">تنیس پلاز</a></p></div><div class="read-more-wrap">سبد توپ و توپ جمع کن</div><div class="pro_gallery"><div class="product-gallery"><img src="https://alo-varzesh.com/storage/products/own.jpg"/></div></div><section class="related-products"><img src="https://alo-varzesh.com/storage/products/other.jpg"/></section><a href="tel:02192002635">پشتیبانی سایت</a>`;
 const offer=parseOffer(avSeed,html,observed);assert.equal(offer.businessId,'2658');assert.equal(offer.phone,null);assert.deepEqual(offer.amenities,['سبد توپ','توپ جمع کن']);assert.deepEqual(offer.photos,['https://alo-varzesh.com/storage/products/own.jpg']);assert.equal(offer.availabilityStatus,'open');assert.deepEqual(parseAloServices([{name:'اجاره راکت',price:250000,availability_count:2,is_required:false},{name:'آگهی ویژه',price:10}]),[{name:'اجاره راکت',price:250000,available:true,required:false}]);
});
test('rate limiting stops all remaining pages for that source and sport comes from the actual category',async()=>{
 const {aloSeed}=await import('../src/lib/crawler/alo-reader.ts');const requests=[];
 const results=await crawlSources([avSeed,{...avSeed,id:'alo-varzesh-3456',url:'https://alo-varzesh.com/products/3456/'}],async u=>{requests.push(u);return u.endsWith('robots.txt')?{status:200,text:'User-agent: *\nAllow: /',retryAfter:null}:{status:429,text:'',retryAfter:'60'};});assert.equal(requests.length,2);assert.equal(results[1].code,'source_cooldown');
 assert.equal(aloSeed('<h1>زمین ۱ تنیس بابایی</h1><nav class="breadcrumb"><a href="/services?category=207">تنیس</a><span>تنیس و پدل بابایی</span></nav>','3440').sport,'tennis');
 assert.throws(()=>aloSeed('<h1>سالن تنیس روی میز</h1><nav class="breadcrumb"><a href="/services?category=208">تنیس روی میز</a></nav>','1'));
});
test('national audit can retain an out-of-area club without allowing it into the Tehran parser by default',()=>{
 const html=asHtml().replace('35.808737','26.55').replace('51.38831','54.02').replace('تهران، ولنجک، باشگاه تنیس پلاز','هرمزگان - کیش - شهرک المپیک');assert.throws(()=>parseOffer(asSeed,html,observed));const offer=parseOffer(asSeed,html,observed,true);assert.deepEqual(offer.coordinate,[26.55,54.02]);assert.match(offer.address,/^کیش، محدوده شهرک المپیک/);
});
test('crawler cadence is measured from the start, so a 15-minute scheduler does not skip every second run',async()=>{
 const db=new PGlite();try{let calls=0;const catalog=await createExternalCatalog(db,async()=>{calls++;return []});await catalog.run();assert.equal(calls,1);assert.equal((await catalog.run()).skipped,true);const timing=(await db.query("select extract(epoch from (c.next_run-r.started_at))::float seconds from sport_crawl_control c cross join sport_crawl_runs r")).rows[0];assert.ok(timing.seconds>=899&&timing.seconds<=901);await db.query("update sport_crawl_control set next_run=now()-interval '1 second',lease_until=now()-interval '1 second'");await catalog.run();assert.equal(calls,2);}finally{await db.close();}
});
