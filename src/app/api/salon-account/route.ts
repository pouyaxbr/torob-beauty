import {serviceUrl} from "../../../lib/service-url";
import {cookies} from "next/headers";
import {visitorCookie,readVisitorToken} from "../../../lib/server/visitor-session";
import {json} from "../../../lib/integration";
async function handler(request:Request){
 const key=process.env.INVENTORY_SERVICE_KEY,base=process.env.INVENTORY_SERVICE_URL;
 if(!key || !base)return json({error:"ارتباط برقرار نشد."},503);
 const visitor=readVisitorToken((await cookies()).get(visitorCookie)?.value,key);if(!visitor)return json({error:"ابتدا وارد حسابت شو."},401);
 if(request.method!=="GET"){try{if(!request.headers.get("origin") || new URL(request.headers.get("origin")!).host!==request.headers.get("host"))return json({error:"درخواست معتبر نیست."},403);}catch{return json({error:"درخواست معتبر نیست."},403);}}
 try{
 const url=serviceUrl(request.method==="GET"?"/shopper-account":request.method==="POST"?"/shopper-review":"/shopper-profile",base);let body;
 if(request.method==="GET"){url.searchParams.set("slug",new URL(request.url).searchParams.get("slug") || "");url.searchParams.set("visitorId",visitor.id);}else{const text=await request.text();if(Buffer.byteLength(text)>8192)return json({error:"درخواست معتبر نیست."},413);body=JSON.stringify({...JSON.parse(text),visitorId:visitor.id});}
 const r=await fetch(url,{method:request.method,headers:{authorization:`Bearer ${key}`,"content-type":"application/json"},body,cache:"no-store",signal:AbortSignal.timeout(12000)});return json(await r.json(),r.status);
 }catch{return json({error:"دریافت اطلاعات انجام نشد؛ دوباره تلاش کن."},503);}
}
export const GET=handler;export const PATCH=handler;export const POST=handler;
