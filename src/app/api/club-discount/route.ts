import {serviceUrl} from "../../../lib/service-url";
import {json} from "../../../lib/integration";
export async function POST(request:Request){
  try{if(!request.headers.get("origin") || new URL(request.headers.get("origin")!).host!==request.headers.get("host"))return json({error:"درخواست معتبر نیست."},403);}catch{return json({error:"درخواست معتبر نیست."},403);}
  const key=process.env.INVENTORY_SERVICE_KEY,base=process.env.INVENTORY_SERVICE_URL;
  if(!key || !base)return json({error:"ارتباط برقرار نشد."},503);
  try{const body=await request.text();if(Buffer.byteLength(body)>2048)return json({error:"درخواست معتبر نیست."},413);
    const r=await fetch(serviceUrl("/public-discount",base),{method:"POST",headers:{authorization:`Bearer ${key}`,"content-type":"application/json"},body,cache:"no-store",signal:AbortSignal.timeout(10000)});return json(await r.json(),r.status);
  }catch{return json({error:"بررسی کد انجام نشد؛ دوباره تلاش کن."},503);}
}
