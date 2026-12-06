import {mkdir} from "node:fs/promises";
import {dirname} from "node:path";
import {createServer} from "node:http";
import {PGlite} from "@electric-sql/pglite";
import {createInventoryService} from "../src/lib/server/inventory-service.ts";
const key=process.env.INVENTORY_SERVICE_KEY;
if(!key || key.length<24)throw Error("INVENTORY_SERVICE_KEY must be configured");
const dataPath=process.env.INVENTORY_DATABASE_PATH || "./work/inventory-postgres";
await mkdir(dirname(dataPath),{recursive:true});
const db=new PGlite(dataPath),handle=await createInventoryService(db,key);
const server=createServer(async(req,res)=>{
 try{
  const request=new Request(new URL(req.url,"http://127.0.0.1:3101"),{method:req.method,headers:req.headers,...(!["GET","HEAD"].includes(req.method)?{body:req,duplex:"half"}:{})});
  const response=await handle(request);res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500,{"content-type":"application/json"});res.end(JSON.stringify({error:"درخواست انجام نشد."}));}
});
server.listen(3101,"127.0.0.1",()=>console.log("Shared demo PostgreSQL inventory ready on 127.0.0.1:3101"));
async function stop(){server.close();await db.close();process.exit(0);}
process.on("SIGINT",stop);process.on("SIGTERM",stop);
