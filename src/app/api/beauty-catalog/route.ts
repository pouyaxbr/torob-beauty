import {shortlistedBeautyVenues} from "../../../lib/beauty-crawler/shortlist";
import {serviceUrl} from '../../../lib/service-url';
import {json} from '../../../lib/integration';
export const runtime='nodejs';
export async function GET(){
 if(process.env.VERCEL_ENV==='production')return json({venues:shortlistedBeautyVenues()});
 const base=process.env.INVENTORY_SERVICE_URL,key=process.env.INVENTORY_SERVICE_KEY;
 if(!base||!key)return json({venues:[],error:'catalog_not_configured'},503);
 try{const r=await fetch(serviceUrl('/beauty-catalog',base),{headers:{authorization:'Bearer '+key},cache:'no-store',signal:AbortSignal.timeout(10000)});return json(await r.json(),r.status);}catch{return json({venues:[],error:'catalog_unavailable'},503);}
}
