import { createHmac, timingSafeEqual } from "node:crypto";
export const visitorCookie="sport_demo_visitor";
export const demoVisitor={id:"demo-athlete",name:"کاربر آزمایشی",firstName:"کاربر",lastName:"آزمایشی",phone:"09000000000"};
export function createVisitorToken(key:string,now=Date.now()) {
  const value=Buffer.from(JSON.stringify({sub:demoVisitor.id,exp:now+86400000})).toString("base64url");
  return value+"."+createHmac("sha256",key).update("demo-visitor:"+value).digest("base64url");
}
export function readVisitorToken(token:string|undefined,key:string,now=Date.now()) {
  if(!token || !key)return null;
  const [value,sig,...extra]=token.split(".");
  if(!value || !sig || extra.length)return null;
  const expected=createHmac("sha256",key).update("demo-visitor:"+value).digest("base64url");
  const received=Buffer.from(sig),wanted=Buffer.from(expected);
  if(received.length!==wanted.length || !timingSafeEqual(received,wanted))return null;
  try{const payload=JSON.parse(Buffer.from(value,"base64url").toString());return payload.sub===demoVisitor.id && Number.isFinite(payload.exp) && payload.exp>now ? demoVisitor : null;}catch{return null;}
}
