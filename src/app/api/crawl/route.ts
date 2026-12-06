import {allowed,json} from "../../../lib/integration";
import {serviceUrl} from "../../../lib/service-url";
export const runtime="nodejs";
export const maxDuration=60;
export async function GET(request:Request){
 if(process.env.SITE_MODE!=="mixin")return new Response(null,{status:204});
 if(!allowed(request,"CRON_SECRET"))return json({error:"unauthorized"},401);
 const base=process.env.INVENTORY_SERVICE_URL,key=process.env.INVENTORY_SERVICE_KEY;if(!base||!key)return json({error:"not_configured"},503);
 try{const r=await fetch(serviceUrl('/beauty-crawl',base),{method:'POST',headers:{authorization:`Bearer ${key}`},cache:'no-store',signal:AbortSignal.timeout(55000)});return json(await r.json(),r.status);}catch{return json({error:'crawl_failed'},503);}
}
