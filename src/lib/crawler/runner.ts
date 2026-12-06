import {seeds,permittedUrl,sourceHosts} from './sources.ts';
import {parseOffer,parseAloServices} from './parse.ts';
import {masterAmenities} from './normalize.ts';
import type {Source,SourceOffer,Seed} from './types.ts';
export function robotsAllowed(text:string,path:string,agent="torobsportdemobot"){
 const groups:{agents:string[];rules:{allow:boolean;path:string}[]}[]=[];let group:typeof groups[number]|undefined,hasRule=false;
 for(const raw of text.split(/\r?\n/)){const line=raw.split('#')[0].trim(),m=line.match(/^([^:]+):\s*(.*)$/);if(!m)continue;const key=m[1].toLowerCase(),value=m[2].trim();if(key==='user-agent'){if(!group||hasRule){group={agents:[],rules:[]};groups.push(group);hasRule=false;}group.agents.push(value.toLowerCase());}else if(group&&['allow','disallow'].includes(key)){hasRule=true;if(value)group.rules.push({allow:key==='allow',path:value});}}
 const specific=groups.filter(g=>g.agents.some(a=>a!=='*'&&agent.toLowerCase().startsWith(a))),matching=specific.length?specific:groups.filter(g=>g.agents.includes('*'));let winner:{allow:boolean;length:number}|undefined;
 for(const r of matching.flatMap(g=>g.rules)){const expression=r.path.split('*').map(p=>p.replace(/[.+?^${}()|[\]\\]/g,'\\$&')).join('.*').replace(/\\\$$/,'$');if(new RegExp('^'+expression).test(path)&&(!winner||r.path.length>winner.length||r.path.length===winner.length&&r.allow))winner={allow:r.allow,length:r.path.length};}
 return winner?.allow??true;
}
export type CrawlResult={id:string;source:Source;status:'ok'|'error'|'gone'|'blocked';code:string;offer?:SourceOffer};
const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
export async function boundedGet(url:string,source:Source,robots=false){
 if(!permittedUrl(url,source,robots))throw Error('url_not_allowed');
 let current=url;
 for(let hop=0;hop<3;hop++){
 const response=await fetch(current,{redirect:'manual',signal:AbortSignal.timeout(8000),headers:{'user-agent':'TorobSportDemoBot/0.2 (+product demo; public venue pages)','accept':robots?'text/plain':current.includes('/services')?'application/json':'text/html',...(new URL(current).pathname==='/services'?{'x-requested-with':'XMLHttpRequest'}:{})}});
 if([301,302,303,307,308].includes(response.status)){await response.body?.cancel();const next=new URL(response.headers.get('location')||'',current).href;if(!permittedUrl(next,source,robots))throw Error('redirect_not_allowed');current=next;continue;}
 if(!response.ok){await response.body?.cancel();return {status:response.status,text:'',retryAfter:response.headers.get('retry-after')};}
 const reader=response.body?.getReader();if(!reader)throw Error('empty_body');const chunks:Uint8Array[]=[];let total=0;try{while(true){const{done,value}=await reader.read();if(done)break;total+=value.length;if(total>(robots?128000:3000000)){await reader.cancel();throw Error('body_too_large');}chunks.push(value);}}finally{reader.releaseLock();}
 return {status:response.status,text:Buffer.concat(chunks).toString('utf8'),retryAfter:null};
 }
 throw Error('redirect_limit');
}
export async function crawlSources(selected:Seed[]=seeds,get=boundedGet):Promise<CrawlResult[]>{
 const deadline=Date.now()+40000;
 const groups=await Promise.all((Object.keys(sourceHosts) as Source[]).map(async source=>{
  const entries=selected.filter(s=>s.source===source),result:CrawlResult[]=[];if(!entries.length)return result;
  let robots:string;try{const r=await get('https://'+sourceHosts[source]+'/robots.txt',source,true);if(r.status!==200&&r.status!==404)throw Error('robots_unavailable');robots=r.text;}catch{return entries.map(s=>({id:s.id,source,status:'blocked' as const,code:'robots_unavailable'}));}
  let paused=false;
  for(const seed of entries){
   if(paused){result.push({id:seed.id,source,status:'error',code:'source_cooldown'});continue;}
   if(Date.now()>deadline){result.push({id:seed.id,source,status:'error',code:'run_deadline'});continue;}
   if(!robotsAllowed(robots,new URL(seed.url).pathname)||!robotsAllowed(robots,decodeURIComponent(new URL(seed.url).pathname))){result.push({id:seed.id,source,status:'blocked',code:'robots_denied'});continue;}
   await delay(source==='alo-varzesh'?3000:900);
   try{
    let page=await get(seed.url,source);if(page.status===429){paused=true;throw Error('retry_deferred');}if(page.status>=500){const wait=Number(page.retryAfter);if(page.retryAfter&&(!Number.isFinite(wait)||wait>2))throw Error('retry_deferred');await delay(1200);if(Date.now()>deadline)throw Error('retry_deferred');page=await get(seed.url,source);}
    if([404,410].includes(page.status)){result.push({id:seed.id,source,status:'gone',code:'http_'+page.status});continue;}
    if(page.status!==200)throw Error('http_'+page.status);
    const offer=parseOffer(seed,page.text);
    if(source==='alo-varzesh'&&Date.now()<deadline){const servicesUrl=`https://alo-varzesh.com/products/${seed.id.split('-').at(-1)}/services`;if(robotsAllowed(robots,new URL(servicesUrl).pathname)){try{await delay(source==='alo-varzesh'?3000:900);const response=await get(servicesUrl,source);if(response.status===429)paused=true;if(response.status===200){offer.services=parseAloServices(JSON.parse(response.text));offer.amenities=masterAmenities([...offer.amenities,...offer.services.filter(s=>s.available).map(s=>s.name)]).amenities;}}catch{/* The main public page remains valid when optional services are unavailable. */}}}
    result.push({id:seed.id,source,status:'ok',code:'ok',offer});
   }catch(e){const code=e instanceof Error&&/^(http_\d+|retry_deferred|redirect_not_allowed|url_not_allowed|body_too_large)$/.test(e.message)?e.message:'fetch_or_parse_failed';result.push({id:seed.id,source,status:'error',code});}
  }return result;
 }));return groups.flat();
}
