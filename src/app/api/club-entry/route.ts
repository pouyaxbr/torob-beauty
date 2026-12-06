import {cookies} from "next/headers";
import {createVisitorToken,visitorCookie} from "../../../lib/server/visitor-session";
import {serviceUrl} from "../../../lib/service-url";
import {json} from "../../../lib/integration";
export const runtime="nodejs";
export async function GET(request:Request){
 const key=process.env.INVENTORY_SERVICE_KEY,base=process.env.INVENTORY_SERVICE_URL;
 if(!key||!base)return json({error:"ارتباط برقرار نشد."},503);
 try{
  const ticket=new URL(request.url).searchParams.get("ticket");
  const r=await fetch(serviceUrl("/consume-handoff",base),{method:"POST",headers:{authorization:`Bearer ${key}`,"content-type":"application/json"},body:JSON.stringify({ticket}),cache:"no-store",signal:AbortSignal.timeout(12000)}),result=await r.json();
  if(!r.ok)return json(result,r.status);
  if(result.visitorId!=="demo-athlete" || !(result.path.startsWith("/mixin/sites/") || result.path.startsWith("/sites/beauty/")))return json({error:"انتقال معتبر نیست."},400);
  (await cookies()).set(visitorCookie,createVisitorToken(key),{httpOnly:true,sameSite:"lax",secure:new URL(request.url).protocol==="https:" || request.headers.get("x-forwarded-proto")==="https",path:"/",maxAge:86400});
  return new Response(null,{status:303,headers:{location:result.path,"cache-control":"no-store","referrer-policy":"no-referrer"}});
 }catch{return json({error:"انتقال انجام نشد؛ دوباره از ترب بیوتی اقدام کن."},503);}
}
