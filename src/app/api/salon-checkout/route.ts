import {serviceUrl} from "../../../lib/service-url";
import { cookies } from "next/headers";
import { readVisitorToken,visitorCookie } from "../../../lib/server/visitor-session";
import { json } from "../../../lib/integration";
export async function POST(request:Request){
  try{if(!request.headers.get("origin") || new URL(request.headers.get("origin")!).host!==request.headers.get("host"))return json({error:"درخواست معتبر نیست."},403);}catch{return json({error:"درخواست معتبر نیست."},403);}
  const key=process.env.INVENTORY_SERVICE_KEY,base=process.env.INVENTORY_SERVICE_URL;
  if(!key || !base)return json({error:"ارتباط با تقویم برقرار نشد."},503);
  const visitor=readVisitorToken((await cookies()).get(visitorCookie)?.value,key);
  if(!visitor)return json({error:"ابتدا وارد حسابت شو."},401);
  try{
    const text=await request.text();if(Buffer.byteLength(text)>8192)return json({error:"درخواست معتبر نیست."},413);
    const input=JSON.parse(text);

    const response=await fetch(serviceUrl("/public-checkout",base),{method:"POST",headers:{authorization:`Bearer ${key}`,"content-type":"application/json"},body:JSON.stringify({...input,visitorId:visitor.id,customer:{firstName:visitor.firstName,lastName:visitor.lastName,phone:visitor.phone}}),cache:"no-store",signal:AbortSignal.timeout(12000)});
    return json(await response.json(),response.status);
  }catch{return json({error:"نتیجه پرداخت مشخص نشد؛ دوباره تلاش کن."},503);}
}
