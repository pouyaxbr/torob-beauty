import {json} from "../../../lib/integration";
import {serviceUrl} from "../../../lib/service-url";
export async function POST(request:Request){
 const base=process.env.INVENTORY_SERVICE_URL,key=process.env.INVENTORY_SERVICE_KEY;if(!base||!key)return json({error:'not_configured'},503);
 try{
  if(!request.headers.get('origin')||new URL(request.headers.get('origin')!).host!==request.headers.get('host'))return json({error:'invalid_request'},403);
  const body=await request.text();if(Buffer.byteLength(body)>1024)return json({error:'too_large'},413);
  const r=await fetch(serviceUrl('/source-click',base),{method:'POST',body,headers:{authorization:`Bearer ${key}`,'content-type':'application/json','x-client-address':request.headers.get('x-forwarded-for')?.split(',')[0]||'local'},signal:AbortSignal.timeout(10000),cache:'no-store'});return json(await r.json(),r.status);
 }catch{return json({error:'click_failed'},503);}
}
