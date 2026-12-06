import { cookies } from "next/headers";
import { createVisitorToken,readVisitorToken,visitorCookie,demoVisitor } from "../../../lib/server/visitor-session";
import { json } from "../../../lib/integration";
export async function GET(){const jar=await cookies();return json({user:readVisitorToken(jar.get(visitorCookie)?.value,process.env.INVENTORY_SERVICE_KEY || "")});}
export async function POST(request:Request){
  try{if(!request.headers.get("origin") || new URL(request.headers.get("origin")!).host!==request.headers.get("host"))return json({error:"درخواست معتبر نیست."},403);}catch{return json({error:"درخواست معتبر نیست."},403);}
  const key=process.env.INVENTORY_SERVICE_KEY;if(!key)return json({error:"ورود آزمایشی در دسترس نیست."},503);
  const jar=await cookies();jar.set(visitorCookie,createVisitorToken(key),{httpOnly:true,sameSite:"lax",secure:new URL(request.url).protocol==="https:" || request.headers.get("x-forwarded-proto")==="https",path:"/",maxAge:86400});
  return json({user:demoVisitor});
}

export async function DELETE(request:Request){try{if(!request.headers.get("origin") || new URL(request.headers.get("origin")!).host!==request.headers.get("host"))return json({error:"درخواست معتبر نیست."},403);}catch{return json({error:"درخواست معتبر نیست."},403);}(await cookies()).delete(visitorCookie);return json({ok:true});}
