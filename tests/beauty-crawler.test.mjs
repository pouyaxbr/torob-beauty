import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {parseProfile,parseListing,discoverProfiles} from '../src/lib/beauty-crawler/parse.ts';
import {mergeSalons,mapService,telephone,money} from '../src/lib/beauty-crawler/normalize.ts';
import {beautySourceVenues} from '../src/lib/beauty-crawler/catalog.ts';
import {permittedBeautyUrl,crawlBeauty} from '../src/lib/beauty-crawler/runner.ts';
import {createBeautyCatalog} from '../src/lib/server/beauty-catalog.ts';
import {allDemoSlots,venueServices} from '../src/lib/beauty/demo.ts';
const now='2026-12-07T09:00:00Z',url='https://zibatoonline.ir/s/TEST01/';
const schema={ '@type':'BeautySalon',name:'سالن بانوان نمونه',url,telephone:'02112345678',address:{streetAddress:'تهران، خیابان نمونه',addressLocality:'تهران'},geo:{latitude:35.75,longitude:51.42},aggregateRating:{ratingValue:4.8,reviewCount:12},makesOffer:{itemListElement:[{'@type':'Offer',itemOffered:{name:'کوتاهی مو'},price:'5000000',priceCurrency:'IRR'},{'@type':'Offer',itemOffered:{name:'ژلیش دست'},price:'700000',priceCurrency:'IRT'},{'@type':'Offer',itemOffered:{name:'ژلیش پا'},price:'600000',priceCurrency:'IRT'}]}};
const html=data=>`<script type="application/ld+json">${JSON.stringify(data)}</script><a href="/s/TEST01/book/">رزرو</a>`;
const observation=()=>parseProfile('zibato',url,html(schema),now);
test('observed prices preserve currency and service variants; public calendars are never fabricated',()=>{
 const row=observation();assert.equal(row.services[0].price,500000);assert.equal(row.services[1].serviceId,'gel-manicure');assert.equal(row.services[2].serviceId,'gel-pedicure');assert.equal(row.appointments,null);
 const venues=beautySourceVenues(mergeSalons([row]),Date.parse(now));assert.equal(venues.length,1);
 assert.equal(venues[0].source.services[1].price,null);
 assert.equal(venues[0].source.services[1].serviceId,'gel-manicure');assert.equal(venues[0].connection,'external');const selection={audience:'women',category:'hair',serviceId:'haircut',date:'2026-12-08'};
 assert.equal(venueServices(venues[0],selection).length,1);assert.equal(venueServices(venues[0],selection)[0].price,500000);assert.deepEqual(allDemoSlots(venues[0],selection),[]);
 assert.equal(money('۵۰۰','تومان'),null);assert.equal(money(5000000,'USD'),null);assert.equal(telephone('0211234••••'),null);assert.equal(telephone('+982112345678'),'02112345678');assert.equal(mapService('پکیج اصلاح مو و ریش').serviceId,null);
});
test('distinct salon services keep separate IDs and bundles do not inherit a core service price', () => {
  assert.equal(mapService('رنگ ریشه').serviceId, 'root-color');
  assert.equal(mapService('ژلیش دست و مانیکور').serviceId, 'gel-manicure');
  assert.equal(mapService('لایت دکلره').serviceId, 'hair-lightening');
  assert.equal(mapService('ریموو اکستنشن مژه').serviceId, 'lash-removal');
  assert.equal(mapService('رنگ مژه').serviceId, 'lash-tint');
  assert.equal(mapService('تینت ابرو').serviceId, 'brow-tint');
  assert.equal(mapService('رنگ مژه و ابرو').serviceId, null);
  assert.equal(mapService('لیفت مژه همراه رنگ').serviceId, null);
  assert.equal(mapService('کاشت مژه موقت').serviceId, null);
  assert.equal(mapService('ترمیم ناخن شکسته').serviceId, 'nail-repair');
  assert.deepEqual(mapService('مانیکور و پدیکور ژلیش'), {serviceId:null, category:'nails'});
  assert.equal(mapService('ژلیش دست و فرنچ ناخن').serviceId, null);
  const row = observation();
  row.services[0] = {...row.services[0], name:'بالیاژ مو', serviceId:'color'};
  const [venue] = beautySourceVenues(mergeSalons([row]), Date.parse(now));
  assert.equal(venue.source.services[0].serviceId, 'hair-lightening');
});
test('a directory point, hidden phone or a duplicate name cannot manufacture a bookable salon',()=>{
 const a=observation(),b={...a,id:'other',coordinate:[35.83,51.48],address:'نشانی دیگر'};assert.equal(mergeSalons([a,b]).length,2);
 const c={...a,id:'third',evidence:{...a.evidence,source:'maahsho'}};const merged=mergeSalons([a,c]);assert.equal(merged.length,1);assert.equal(merged[0].rating.count,12);assert.equal(merged[0].observations.length,2);
 assert.equal(beautySourceVenues(mergeSalons([{...a,coordinatePrecision:'area'}]),Date.parse(now))[0].coordinate,null);assert.equal(mergeSalons([{...a,audiences:[]}])[0].publishable,false);assert.equal(mergeSalons([{...a,coordinate:[31,48]}])[0].publishable,false);assert.equal(mergeSalons([{...a,coordinate:null,city:'تهران',address:'ورامین، خیابان نمونه'}])[0].publishable,false);
 assert.deepEqual(beautySourceVenues(merged,Date.parse(now)+8*86400000),[]);
});
test('JSON-LD arrays, malformed scripts and listings retain field provenance without importing reviews',()=>{
 const row=parseProfile('freshu','https://freshu.ir/salons/barber/tehran/test',`<script type="application/ld+json">bad</script>${html([schema])}`,now);assert.equal(row.fieldEvidence.phone.source,'freshu');assert.equal(row.phone,'02112345678');assert.equal('reviews' in row,false);
 const listing=html({'@type':'SearchResultsPage',mainEntity:{itemListElement:[{item:{...schema,url:'https://behtarino.com/p/test~salon'}}]}});assert.equal(parseListing('behtarino','https://behtarino.com/r/x/تهران',listing,now).length,1);
 const missingPhone={...schema,telephone:undefined};const unrelated=html({'@type':'SearchResultsPage',mainEntity:{itemListElement:[{item:{...missingPhone,url:'https://behtarino.com/p/test~salon'}}]}})+'<main><a href="tel:02199999999">تبلیغ دیگر</a></main>';assert.equal(parseListing('behtarino','https://behtarino.com/r/x/تهران',unrelated,now)[0].phone,null);
 assert.equal(discoverProfiles('zibato','https://zibatoonline.ir/city/tehran/','<a href="/s/ABC/">A</a><a href="https://evil.test/s/ABC/">B</a><a href="/s/ABC/">A</a>').length,1);
});
test('crawler blocks unapproved URLs and source-specific robots, and keeps previous observations on a failed fetch',async()=>{
 assert.equal(permittedBeautyUrl('https://zibatoonline.ir@127.0.0.1/s/ABC/','zibato'),false);assert.equal(permittedBeautyUrl('http://zibatoonline.ir/s/ABC/','zibato'),false);assert.equal(permittedBeautyUrl('https://zibatoonline.ir/admin/','zibato'),false);
 let called=0;const blocked=await crawlBeauty({only:[{source:'zibato',url}],pause:async()=>{},now:()=>Date.parse(now),get:async(u,s,robots)=>{if(robots)return{status:200,text:'User-agent: TorobBeautyDemoBot\nDisallow: /\nUser-agent: *\nAllow: /'};called++;return{status:200,text:html(schema)};}});assert.equal(called,0);assert.equal(blocked.results[0].status,'blocked');
 const previous=[observation()],failed=await crawlBeauty({only:[{source:'zibato',url}],previous,pause:async()=>{},now:()=>Date.parse(now),get:async(u,s,robots)=>({status:robots?404:500,text:''})});assert.equal(failed.observations.length,1);assert.equal(failed.results[0].code,'http_500');
 const gone=await crawlBeauty({only:[{source:'zibato',url}],previous,pause:async()=>{},now:()=>Date.parse(now),get:async(u,s,robots)=>({status:robots?404:410,text:''})});assert.equal(gone.salons[0].publishable,false);
});
test('catalog jobs are leased and cooled down; reading the catalog never starts a crawl',async()=>{
 const db=new PGlite();let calls=0;try{const catalog=await createBeautyCatalog(db,async()=>{calls++;return {version:1,startedAt:now,completedAt:now,discovered:1,observations:[observation()],salons:mergeSalons([observation()]),results:[]};});await catalog.publicList();assert.equal(calls,0);await catalog.run();await catalog.run();assert.equal(calls,1);assert.equal((await catalog.read()).observations.length,1);}finally{await db.close();}
});

test('old and new listings use the business name and coordinate-derived public address', () => {
  const name = 'سالن زیبایی لیان ۳۰٪ تخفیف رنگ و لایت';
  const address = 'تهران، خیابان خصوصی، کوچه نمونه، پلاک 64';
  const row = parseProfile('zibato', url, html({...schema, name, description:'خدمات بانوان', address:{...schema.address, streetAddress:address}}), now);
  assert.equal(row.name, 'سالن زیبایی لیان');
  assert.equal(row.address, address);
  const old = {...row, name, shortAddress:address};
  const [publicVenue] = beautySourceVenues(mergeSalons([old]), Date.parse(now));
  assert.equal(publicVenue.name, 'سالن زیبایی لیان');
  assert.equal(publicVenue.district, 'تهران، محدوده گاندی');
  const [approximate] = beautySourceVenues(mergeSalons([{...old, coordinatePrecision:'area'}]), Date.parse(now));
  assert.equal(approximate.district, 'تهران');
  assert.equal(approximate.coordinate, null);
  assert.deepEqual(beautySourceVenues(mergeSalons([{...old, name:'۳۰٪ تخفیف رنگ و هایلایت!!'}]), Date.parse(now)), []);
});
