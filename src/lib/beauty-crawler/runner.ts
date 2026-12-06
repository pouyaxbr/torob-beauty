import {robotsAllowed} from '../crawler/runner.ts';
import {discoverProfiles,parseListing,parseProfile} from './parse.ts';
import {mergeSalons} from './normalize.ts';
import type {BeautySource,CrawlReport,SalonObservation} from './model.ts';
export const beautyHosts:Record<BeautySource,string>={freshu:'freshu.ir',behtarino:'behtarino.com',maahsho:'maahsho.com',zibato:'zibatoonline.ir'};
export const beautyEntryPoints:{source:BeautySource;url:string}[]=[
 {source:'freshu',url:'https://freshu.ir/salons'},
 {source:'behtarino',url:'https://behtarino.com/r/'+encodeURIComponent('سالن-زیبایی')+'/'+encodeURIComponent('تهران')},
 {source:'behtarino',url:'https://behtarino.com/r/'+encodeURIComponent('آرایشگاه-مردانه')+'/'+encodeURIComponent('تهران')},
 {source:'maahsho',url:'https://maahsho.com/tehran-no/lounge/'},
 {source:'zibato',url:'https://zibatoonline.ir/city/tehran/'},
 {source:'zibato',url:'https://zibatoonline.ir/s/TEHM01/'},
 {source:'zibato',url:'https://zibatoonline.ir/s/TEHZ01/'},
];
export function permittedBeautyUrl(url:string,source:BeautySource,robots=false){try{const u=new URL(url);if(u.protocol!=='https:'||u.hostname!==beautyHosts[source]||u.username||u.password||u.port||u.search||u.hash)return false;const p=decodeURIComponent(u.pathname);if(robots)return p==='/robots.txt';return source==='freshu'?p==='/salons'||/^\/salons\/(hair|barber|nails|brows|skin|makeup)\/tehran\/[^/]+\/?$/.test(p):source==='behtarino'?/^\/(p\/[^/]+\/?|r\/[^/]+\/تهران\/?$)/.test(p):source==='maahsho'?/^\/(place\/[^/]+\/|tehran-no\/lounge\/)$/i.test(p):(p==='/search/'||p==='/city/tehran/')||/^\/s\/[A-Za-z0-9_-]+\/$/.test(p);}catch{return false;}}
export async function getBeautyPage(url:string,source:BeautySource,robots=false){
 if(!permittedBeautyUrl(url,source,robots))throw Error('url_not_allowed');let target=url;
 for(let redirects=0;redirects<3;redirects++){
  const response=await fetch(target,{redirect:'manual',signal:AbortSignal.timeout(15000),headers:{'user-agent':'TorobBeautyDemoBot/0.1 (+public business facts; bounded evaluation)','accept':robots?'text/plain':'text/html'}});
  if([301,302,303,307,308].includes(response.status)){await response.body?.cancel();target=new URL(response.headers.get('location')||'',target).href;if(!permittedBeautyUrl(target,source,robots))throw Error('redirect_not_allowed');continue;}
  if(!response.ok){await response.body?.cancel();return {status:response.status,text:''};}
  const reader=response.body?.getReader();if(!reader)throw Error('empty_body');let size=0;const chunks:Uint8Array[]=[];
  try{for(;;){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>(robots?128000:3000000)){await reader.cancel();throw Error('body_too_large');}chunks.push(value);}}finally{reader.releaseLock();}
  return {status:response.status,text:Buffer.concat(chunks).toString('utf8')};
 }throw Error('redirect_limit');
}
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
export async function crawlBeauty({previous=[],limit=24,budgetMs=45000,get=getBeautyPage,now=()=>Date.now(),pause=sleep,only}: {previous?:SalonObservation[];limit?:number;budgetMs?:number;get?:typeof getBeautyPage;now?:()=>number;pause?:(ms:number)=>Promise<unknown>;only?:{source:BeautySource;url:string}[]}={}):Promise<CrawlReport>{
 const startedAt=new Date(now()).toISOString(),deadline=now()+budgetMs,results:CrawlReport['results']=[],observations:SalonObservation[]=[];let discovered=0;
 const entries=only||beautyEntryPoints;
 await Promise.all((Object.keys(beautyHosts) as BeautySource[]).map(async source=>{
  const roots=entries.filter(e=>e.source===source);if(!roots.length)return;
  let robots:string;try{const r=await get('https://'+beautyHosts[source]+'/robots.txt',source,true);if(![200,404].includes(r.status))throw Error();robots=r.text;}catch{results.push(...roots.map(e=>({...e,status:'blocked' as const,code:'robots_unavailable'})));return;}
  let cooldown=false;const candidates:{url:string;audience?:'women'|'men';category?:string}[]=[];
  const allowed=(url:string)=>permittedBeautyUrl(url,source)&&robotsAllowed(robots,new URL(url).pathname,'torobbeautydemobot')&&robotsAllowed(robots,decodeURIComponent(new URL(url).pathname),'torobbeautydemobot');
  const fetchOne=async(url:string,context:{audience?:'women'|'men';category?:string}={},listing=false)=>{
   if(cooldown||now()>deadline){results.push({source,url,status:'error',code:cooldown?'source_cooldown':'run_deadline'});return;}
   if(!allowed(url)){results.push({source,url,status:'blocked',code:'robots_denied'});return;}
   try{await pause(1000);const response=await get(url,source);if([403,429].includes(response.status)){cooldown=true;results.push({source,url,status:'blocked',code:'http_'+response.status});return;}if(response.status!==200){results.push({source,url,status:[404,410].includes(response.status)?'gone':'error',code:'http_'+response.status});return;}
    const observedAt=new Date(now()).toISOString();if(listing){candidates.push(...discoverProfiles(source,url,response.text));observations.push(...parseListing(source,url,response.text,observedAt));}else observations.push(parseProfile(source,url,response.text,observedAt,context));results.push({source,url,status:'ok',code:'ok'});
   }catch(e){results.push({source,url,status:'error',code:e instanceof Error&&['business_schema_missing','name_missing','url_not_allowed','redirect_not_allowed','body_too_large','redirect_limit'].includes(e.message)?e.message:'fetch_or_parse_failed'});}
  };
  for(const root of roots){const isProfile=source==='freshu'?root.url.includes('/tehran/'):source==='behtarino'?new URL(root.url).pathname.startsWith('/p/'):source==='maahsho'?root.url.includes('/place/'):new URL(root.url).pathname.startsWith('/s/');await fetchOne(root.url,{},!isProfile);}
  const unique=[...new Map(candidates.map(e=>[e.url,e])).values()];discovered+=unique.length;
  // Rotate through stale profiles, balancing service categories rather than re-fetching the first page forever.
  const due=unique.filter(e=>!previous.some(o=>o.evidence.url===e.url&&now()-Date.parse(o.evidence.observedAt)<24*3600000));
  const buckets=new Map<string,typeof due>();for(const item of due){const key=item.category||'all';buckets.set(key,[...(buckets.get(key)||[]),item]);}const ordered:typeof due=[];while([...buckets.values()].some(b=>b.length)){for(const b of buckets.values()){const next=b.shift();if(next)ordered.push(next);}}
  for(const candidate of ordered.slice(0,Math.max(0,limit)))await fetchOne(candidate.url,candidate);
 }));
 const byId=new Map<string,SalonObservation>();for(const row of [...previous,...observations]){const old=byId.get(row.id);if(!old||Date.parse(old.evidence.observedAt)<=Date.parse(row.evidence.observedAt))byId.set(row.id,row);}
 const unavailable=new Set(results.filter(r=>r.status==='gone'||r.status==='blocked').map(r=>r.url));
 const mergedObservations=[...byId.values()].map(o=>unavailable.has(o.evidence.url)?{...o,warnings:[...new Set([...o.warnings,'source_unavailable'])]}:o);const salons=mergeSalons(mergedObservations).map(s=>({...s,publishable:s.publishable&&!s.warnings.some(w=>['demo_listing','medical_provider_out_of_scope','source_unavailable'].includes(w))&&now()-Date.parse(s.evidence.observedAt)<7*24*3600000}));
 return {version:1,startedAt,completedAt:new Date(now()).toISOString(),discovered,observations:mergedObservations,salons,results};
}
