import {serviceUrl} from "../../../lib/service-url";
import {json} from '../../../lib/integration';
export async function GET(request:Request){
 const base=process.env.INVENTORY_SERVICE_URL,key=process.env.INVENTORY_SERVICE_KEY;
 if(!base||!key)return json({error:'ارتباط برقرار نشد.'},503);
 try{const url=serviceUrl('/public-reviews',base);url.searchParams.set('venueId',new URL(request.url).searchParams.get('venueId') || '');const r=await fetch(url,{headers:{authorization:`Bearer ${key}`},cache:'no-store',signal:AbortSignal.timeout(12000)});return json(await r.json(),r.status);}catch{return json({error:'دریافت نظرات انجام نشد؛ دوباره تلاش کن.'},503);}
}
