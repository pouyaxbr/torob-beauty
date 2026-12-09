import type {Database, SqlExecutor} from "./database.ts";
import type { DemoInventory } from '../booking/demo-inventory.ts';
import { shopperOrders } from './shopper-account.ts';
export type SalonReview={id:string;venueId:string;orderNumber:string;visitorId:string;name:string;stars:number;comment:string;createdAt:string;updatedAt:string;reply:string;reported:boolean};
export function reviewEligible(order:ReturnType<typeof shopperOrders>[number],now=Date.now()):boolean{
 if(order.items)return order.items.some(i=>i.orderStatus!=='cancelled')&&order.items.filter(i=>i.orderStatus!=='cancelled').every(i=>reviewEligible(i,now));
 const end=Date.parse(`${order.date}T${order.time}:00+03:30`)+order.duration*60000;
 return order.orderStatus!=='cancelled' && order.paymentStatus==='paid' && Number.isFinite(end) && now>=end;
}
export async function createSalonReviews(db:Database, onChange?: (tx: SqlExecutor) => Promise<void>){
 await db.exec(`create table if not exists sport_club_reviews(id text primary key,venue_id text not null,order_number text not null,visitor_id text not null,data jsonb not null,unique(venue_id,order_number));`);
 async function list(venueId:string){return (await db.query<{data:SalonReview}>('select data from sport_club_reviews where venue_id=$1 order by data->>\'createdAt\' desc',[venueId])).rows.map(r=>r.data);}
 async function publicList(venueId:string){return (await list(venueId)).filter(r=>!r.reported).map(({visitorId,orderNumber,reported,...r})=>r);}
 async function ownerList(venueId:string){return (await list(venueId)).map(({visitorId,orderNumber,...r})=>r);}
 async function mine(venueId:string,visitorId:string){return (await list(venueId)).filter(r=>r.visitorId===visitorId);}
 async function submit(data:DemoInventory,venueId:string,visitorId:string,input:any,now=Date.now()){
  const venue=data.venues.find(v=>v.id===venueId && v.published && v.connection==='mixin');
  const order=shopperOrders(data,venueId,visitorId).find(o=>o.orderNumber===input.orderNumber);
  if(!venue || !order || !reviewEligible(order,now))throw Error('ثبت نظر فقط بعد از پایان نوبت برای رزرو پرداخت شده و لغونشده ممکن است.');
  if(!Number.isInteger(input.stars)||input.stars<1||input.stars>5)throw Error('از ۱ تا ۵ ستاره انتخاب کن.');
  if(typeof input.comment!=='string'||input.comment.length>1000)throw Error('نظر را حداکثر در ۱۰۰۰ کاراکتر بنویس.');
  const id=venueId+':'+order.orderNumber,stamp=new Date(now).toISOString();
  const review:SalonReview={id,venueId,orderNumber:order.orderNumber!,visitorId,name:order.customerName?.split(' ')[0] || 'کاربر',stars:input.stars,comment:input.comment.trim(),createdAt:stamp,updatedAt:stamp,reply:'',reported:false};
  // One record per booking. Edits preserve its original timestamp and the club's reply/report.
  return db.transaction(async tx => {
  const rows=await tx.query<{data:SalonReview}>(`insert into sport_club_reviews values($1,$2,$3,$4,$5::jsonb) on conflict(venue_id,order_number) do update set data=sport_club_reviews.data || jsonb_build_object('stars',excluded.data->'stars','comment',excluded.data->'comment','updatedAt',excluded.data->'updatedAt') where sport_club_reviews.visitor_id=excluded.visitor_id returning data`,[id,venueId,order.orderNumber,visitorId,JSON.stringify(review)]);
  if(!rows.rows.length)throw Error('این رزرو متعلق به حساب شما نیست.');
  await onChange?.(tx);
  return rows.rows[0].data;
  });
 }
 async function moderate(venueId:string,input:any){
  if(!['reply','report','restore'].includes(input.action))throw Error('درخواست معتبر نیست.');
  const text=String(input.text || '').trim();
  if(input.action==='reply' && (!text || text.length>1000))throw Error('پاسخ را در ۱ تا ۱۰۰۰ کاراکتر بنویس.');
  const patch=input.action==='reply'?{reply:text}:{reported:input.action==='report'};
  await db.transaction(async tx => {
  const r=await tx.query(`update sport_club_reviews set data=data || $3::jsonb where venue_id=$1 and id=$2 returning id`,[venueId,String(input.id),JSON.stringify(patch)]);
  if(!r.rows.length)throw Error('نظر پیدا نشد.');
  await onChange?.(tx);
  });
 }
 async function enrich<T extends {data:DemoInventory}>(snapshot:T, executor: SqlExecutor = db):Promise<T>{
  const rows=(await executor.query<{venue_id:string;rating:number;count:number}>(`select venue_id,avg((data->>'stars')::int)::float rating,count(*)::int count from sport_club_reviews where coalesce((data->>'reported')::boolean,false)=false group by venue_id`)).rows;
  return {...snapshot,data:{...snapshot.data,venues:snapshot.data.venues.map(v=>{if(v.connection!=='mixin')return v;const r=rows.find(r=>r.venue_id===v.id);return {...v,rating:r?Number(Number(r.rating).toFixed(1)):0,reviews:r?Number(r.count):0};})}};
 }
 return {list,publicList,ownerList,mine,submit,moderate,enrich};
}
