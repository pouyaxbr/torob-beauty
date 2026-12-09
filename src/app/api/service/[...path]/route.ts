import { after } from "next/server";
import {onlineDatabase} from "../../../../lib/server/database";
import {createInventoryService} from "../../../../lib/server/inventory-service";
import {allowed,json} from "../../../../lib/integration";
export const runtime="nodejs";
export const maxDuration=60;
let pending:Promise<Awaited<ReturnType<typeof createInventoryService>>>|undefined;
async function handler(request:Request,context:{params:Promise<{path:string[]}>}){
 if(process.env.SITE_MODE!=="mixin")return json({error:"not_found"},404);
 if(!allowed(request,"INVENTORY_SERVICE_KEY"))return json({error:"unauthorized"},401);
 const connection=process.env.DATABASE_URL,key=process.env.INVENTORY_SERVICE_KEY;
 if(!connection || !key)return json({error:"Database configuration is missing"},503);
 try{
  if(!pending){const database=onlineDatabase(connection,process.env.DATABASE_URL_UNPOOLED || connection);pending=database.initialize(()=>createInventoryService(database.db,key)).catch(async error=>{pending=undefined;await database.close();throw error;});}
  const handle=await pending,{path}=await context.params,url=new URL(request.url);
  url.pathname="/"+path.join("/");
  const response = await handle(new Request(url, request));
  if (response.ok && process.env.MIXIN_WEBHOOK_URL && url.pathname !== "/inventory-webhook-deliver" && request.method !== "GET") {
    const deliveryUrl = new URL("/inventory-webhook-deliver", url);
    after(async () => {
      try {
        await handle(new Request(deliveryUrl, { method: "POST", headers: { authorization: `Bearer ${key}` } }));
      } catch {
        // The retry endpoint can deliver the pending snapshot after a database outage.
      }
    });
  }
  return response;
 }catch{ return json({error:"سرویس موقتا در دسترس نیست؛ دوباره تلاش کن."},503); }
}
export const GET=handler;export const POST=handler;export const PATCH=handler;
