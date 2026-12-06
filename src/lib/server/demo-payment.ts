import {randomBytes,createHash} from 'node:crypto';
import type {Database} from './database.ts';
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
export async function createDemoPayments(db:Database,checkout:(input:any)=>Promise<any>){
 await db.exec(`create table if not exists beauty_payment_intents(id text primary key,visitor_id text not null,payload jsonb not null,status text not null default 'pending',result jsonb,expires_at timestamptz not null)`);
 async function read(token:unknown,visitorId:string){
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))throw Error('شناسه پرداخت معتبر نیست.');
  const row=(await db.query<any>('select * from beauty_payment_intents where id=$1 and visitor_id=$2',[hash(token),visitorId])).rows[0];
  if(!row)throw Error('پرداخت پیدا نشد.');
  if(row.status==='pending'&&Date.parse(row.expires_at)<Date.now())throw Error('مهلت پرداخت گذشته؛ رزرو را دوباره بررسی کن.');
  return row;
 }
 return {
  async issue(input:any,path:string){
   if(input.visitorId!=='demo-athlete'||!/^\/(sites\/beauty|mixin\/sites)\/[a-z0-9-]+$/.test(path)||!Number.isSafeInteger(input.total)||input.total<0||!Number.isInteger(input.revision)||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(input.requestId))throw Error('اطلاعات پرداخت معتبر نیست.');
   const token=randomBytes(32).toString('hex');await db.query("insert into beauty_payment_intents(id,visitor_id,payload,expires_at) values($1,$2,$3::jsonb,now()+interval '10 minutes')",[hash(token),input.visitorId,JSON.stringify({...input,returnPath:path+(input.source==='torob'?'?source=torob&theme='+(input.theme==='dark'?'dark':'light'):'')})]);return {token};
  },
  async status(token:unknown,visitorId:string){const row=await read(token,visitorId);return {status:row.status,total:row.payload.total,gatewayType:row.payload.gatewayType,result:row.result,returnPath:row.payload.returnPath,selection:{items:row.payload.items,courtId:row.payload.courtId,date:row.payload.date,time:row.payload.time,extras:row.payload.extras}};},
  async complete(token:unknown,visitorId:string,outcome:unknown){
   const row=await read(token,visitorId);if(!['success','failure'].includes(String(outcome)))throw Error('نتیجه پرداخت معتبر نیست.');
   if(['success','failure'].includes(row.status))return {returnPath:row.payload.returnPath};
   if(outcome==='failure'){await db.query("update beauty_payment_intents set status='failure',result=$2::jsonb where id=$1 and status='pending'",[row.id,JSON.stringify({error:'پرداخت انجام نشد؛ دوباره انتخاب‌ها را بررسی کن.'})]);return {returnPath:row.payload.returnPath};}
   await db.query("update beauty_payment_intents set status='processing' where id=$1 and status='pending'",[row.id]);
   const fresh=await read(token,visitorId);if(fresh.status==='failure')return {returnPath:row.payload.returnPath};
   try{const result=await checkout(row.payload);await db.query("update beauty_payment_intents set status='success',result=$2::jsonb where id=$1",[row.id,JSON.stringify(result)]);}
   catch(e){await db.query("update beauty_payment_intents set status='failure',result=$2::jsonb where id=$1 and status<>'success'",[row.id,JSON.stringify({error:e instanceof Error?e.message:'رزرو ثبت نشد.'})]);}
   return {returnPath:row.payload.returnPath};
  }
 };
}
