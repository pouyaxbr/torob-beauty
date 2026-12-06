import fs from 'node:fs/promises';
import {parseListing} from '../src/lib/beauty-crawler/parse.ts';
import {mergeSalons,shortSalonAddress,mapService} from '../src/lib/beauty-crawler/normalize.ts';
const report=JSON.parse(await fs.readFile('work/beauty-crawl/catalog.json','utf8'));
// This is an actual saved public response, not hand-authored replacement data.
try{const path='work/beauty-crawl/raw/behtarino-list.html',html=await fs.readFile(path,'utf8'),stat=await fs.stat(path),url='https://behtarino.com/r/'+encodeURIComponent('سالن-زیبایی')+'/'+encodeURIComponent('تهران');report.observations.push(...parseListing('behtarino',url,html,stat.mtime.toISOString()));}catch{}
for(const path of ['work/beauty-crawl/inspect-zibato.json','work/beauty-crawl/inspect-zibato-women.json'])try{const inspected=JSON.parse(await fs.readFile(path,'utf8'));report.observations.push(...inspected.observations);report.results.push(...inspected.results);}catch{}
report.observations=[...new Map(report.observations.map(o=>[o.id,o])).values()].map(o=>({...o,services:o.services.map(s=>({...s,...mapService(s.name)})),shortAddress:shortSalonAddress(o.city,o.shortAddress?.match(/محدوده ([^،]+)/)?.[1]||null,o.address)}));
report.salons=mergeSalons(report.observations).map(s=>({...s,publishable:s.publishable&&!s.warnings.includes('demo_listing')}));
await fs.writeFile('work/beauty-crawl/catalog.json',JSON.stringify(report,null,2)+'\n');
await fs.mkdir('docs/data',{recursive:true});await fs.writeFile('docs/data/beauty-catalog-2026-12-07.json',JSON.stringify(report,null,2)+'\n');
const seed={...report,observations:report.observations.filter(o=>o.city==='تهران'),salons:report.salons.filter(s=>s.city==='تهران'),results:report.results};
await fs.writeFile('src/lib/beauty-crawler/seed.json',JSON.stringify(seed)+'\n');
const counts={};for(const o of report.observations){const key=o.evidence.source;counts[key]??={profiles:0,withPhone:0,withPoint:0,pricedServices:0};counts[key].profiles++;counts[key].withPhone+=!!o.phone;counts[key].withPoint+=!!o.coordinate;counts[key].pricedServices+=o.services.filter(s=>s.price!==null).length;}
console.log(JSON.stringify({discovered:report.discovered,profiles:report.observations.length,published:report.salons.filter(s=>s.publishable).length,publishedWithPoint:report.salons.filter(s=>s.publishable&&s.coordinatePrecision==='point'&&s.coordinate).length,counts},null,2));
