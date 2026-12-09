import {cookies} from "next/headers";
import {readVisitorToken,visitorCookie} from "../../../lib/server/visitor-session";
import {serviceUrl} from "../../../lib/service-url";
import {json} from "../../../lib/integration";
export const runtime="nodejs";
export async function POST(request:Request){
 const key=process.env.INVENTORY_SERVICE_KEY,base=process.env.INVENTORY_SERVICE_URL;
 if(!key||!base)return json({error:"ارتباط برقرار نشد."},503);
 try{
  if(!request.headers.get("origin") || new URL(request.headers.get("origin")!).host!==request.headers.get("host"))return json({error:"درخواست معتبر نیست."},403);
  const visitor=readVisitorToken((await cookies()).get(visitorCookie)?.value,key);
  if(!visitor)return json({error:"ابتدا وارد حسابت شو."},401);
  const text=await request.text();if(Buffer.byteLength(text)>8192)return json({error:"درخواست بیش از حد بزرگ است."},413);
  const input=JSON.parse(text),r=await fetch(serviceUrl("/issue-handoff",base),{method:"POST",headers:{authorization:`Bearer ${key}`,"content-type":"application/json"},body:JSON.stringify({...input,visitorId:visitor.id}),cache:"no-store",signal:AbortSignal.timeout(12000)}),result=await r.json();
  if(!r.ok)return json(result,r.status);
  const target=new URL("/api/salon-entry",process.env.MIXIN_PUBLIC_URL || new URL(request.headers.get("origin")!).origin);target.searchParams.set("ticket",result.ticket);
  return json({url:String(target)});
 }catch{return json({error:"انتقال انجام نشد؛ دوباره تلاش کن."},503);}
}
