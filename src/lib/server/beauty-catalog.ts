import seed from '../beauty-crawler/seed.json' with {type:'json'};
import type {Database} from './database.ts';
import type {CrawlReport} from '../beauty-crawler/model.ts';
import {crawlBeauty} from '../beauty-crawler/runner.ts';
import {beautySourceVenues} from '../beauty-crawler/catalog.ts';
export async function createBeautyCatalog(db:Database,crawl:typeof crawlBeauty=crawlBeauty){
 await db.exec(`create table if not exists beauty_source_catalog(id integer primary key check(id=1),report jsonb,lease_until timestamptz not null,next_run timestamptz not null);insert into beauty_source_catalog values(1,null,'1970-01-01','1970-01-01') on conflict do nothing;`);
 await db.query('update beauty_source_catalog set report=$1::jsonb where id=1 and report is null',[JSON.stringify(seed)]);
 async function read(){return (await db.query<{report:CrawlReport|null}>('select report from beauty_source_catalog where id=1')).rows[0]?.report||null;}
 async function publicList(){const report=await read();return {updatedAt:report?.completedAt||null,venues:beautySourceVenues(report?.salons||[])};}
 async function run(){
  const claimed=(await db.query("update beauty_source_catalog set lease_until=now()+interval '60 seconds',next_run=now()+interval '15 minutes' where id=1 and lease_until<now() and next_run<now() returning id")).rows.length;
  if(!claimed)return {skipped:true,reason:'running_or_cooldown'};
  try{const previous=(await read())?.observations||[],report=await crawl({previous,limit:4,budgetMs:35000});await db.query('update beauty_source_catalog set report=$1::jsonb where id=1',[JSON.stringify(report)]);return {discovered:report.discovered,observations:report.observations.length,salons:report.salons.length,published:report.salons.filter(s=>s.publishable).length,results:report.results};}
  finally{await db.query('update beauty_source_catalog set lease_until=now() where id=1');}
 }
 return {publicList,run,read};
}
