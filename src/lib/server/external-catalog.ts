import {randomUUID} from 'node:crypto';
import type {Database} from './database.ts';
import type {InventorySnapshot} from '../sport/inventory-actions.ts';
import {seeds} from '../crawler/sources.ts';
import {sourceVenues} from '../crawler/catalog.ts';
import {crawlSources,type CrawlResult} from '../crawler/runner.ts';
import type {SourceOffer} from '../crawler/types.ts';
export async function createExternalCatalog(db:Database,runCrawler:typeof crawlSources=crawlSources){
 await db.exec(`create table if not exists sport_external_offers(id text primary key,offer jsonb,last_attempt timestamptz not null,status text not null,code text not null);create table if not exists sport_crawl_control(id integer primary key check(id=1),lease_until timestamptz not null,next_run timestamptz not null);insert into sport_crawl_control values(1,'1970-01-01','1970-01-01') on conflict do nothing;create table if not exists sport_source_clicks(id uuid primary key,offer_id text not null,created_at timestamptz not null default now());create table if not exists sport_crawl_runs(id uuid primary key,started_at timestamptz not null,finished_at timestamptz,result jsonb);`);
 async function save(results:CrawlResult[]){await db.transaction(async tx=>{for(const r of results)await tx.query(`insert into sport_external_offers values($1,$2::jsonb,now(),$3,$4) on conflict(id) do update set offer=coalesce(excluded.offer,sport_external_offers.offer),last_attempt=now(),status=case when excluded.status='error' and sport_external_offers.status in ('gone','blocked') then sport_external_offers.status else excluded.status end,code=excluded.code`,[r.id,r.offer?JSON.stringify(r.offer):null,r.status,r.code]);});}
 async function enrich(snapshot:InventorySnapshot){const rows=(await db.query<{offer:SourceOffer}>("select offer from sport_external_offers where offer is not null and status not in ('gone','blocked') order by id")).rows;const external=sourceVenues(rows.map(r=>r.offer).filter(o=>seeds.some(s=>s.id===o.id)));return {...snapshot,data:{...snapshot.data,venues:[...snapshot.data.venues.filter(v=>!v.external),...external]}};}
 async function run(){
 const claimed=(await db.query(`update sport_crawl_control set lease_until=now()+interval '65 seconds',next_run=now()+interval '15 minutes' where id=1 and lease_until<now() and next_run<now() returning id`)).rows.length;
 if(!claimed)return {skipped:true,reason:'running_or_cooldown'};
 const id=randomUUID();await db.query('insert into sport_crawl_runs(id,started_at) values($1,now())',[id]);
 try{const results=await runCrawler();await save(results);const summary=results.map(({offer,...r})=>({...r,...(offer?{slots:offer.slots.length,hasPrice:offer.priceFrom!==null}:{})}));await db.query('update sport_crawl_runs set finished_at=now(),result=$2::jsonb where id=$1',[id,JSON.stringify(summary)]);return {id,results:summary};}
 finally{await db.query("update sport_crawl_control set lease_until=now() where id=1");}
 }
 async function click(input:any){
  if(typeof input.offerId!=="string"||!/^(aloplay|alo-varzesh|asansports)-[a-z0-9]{1,20}$/.test(input.offerId)||typeof input.requestId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.requestId))return false;
  if(!seeds.some(s=>s.id===input.offerId))return false;
  const row=(await db.query<{id:string}>("select id from sport_external_offers where id=$1 and offer is not null and status not in ('gone','blocked')",[input.offerId])).rows[0];if(!row)return false;
  await db.query('insert into sport_source_clicks(id,offer_id) values($1,$2) on conflict do nothing',[input.requestId,input.offerId]);return true;
 }
 return {save,enrich,run,click};
}
