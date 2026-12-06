import {cookies} from 'next/headers';
import {visitorCookie,readVisitorToken} from '../../../lib/server/visitor-session';
import {serviceUrl} from '../../../lib/service-url';
import {json} from '../../../lib/integration';
async function handle(request:Request){
 const key=process.env.INVENTORY_SERVICE_KEY,base=process.env.INVENTORY_SERVICE_URL;
 if(!key||!base)return json({error:'ارتباط برقرار نشد.'},503);
 const visitor=readVisitorToken((await cookies()).get(visitorCookie)?.value,key);if(!visitor)return json({error:'ابتدا وارد حسابت شو.'},401);
 try{
  let input:any,path:string;
  if(request.method==='GET'){input={token:new URL(request.url).searchParams.get('token')};path='/payment-status';}
  else{if(!request.headers.get('origin')||new URL(request.headers.get('origin')!).host!==request.headers.get('host'))return json({error:'درخواست معتبر نیست.'},403);const body=await request.text();if(Buffer.byteLength(body)>8192)return json({error:'درخواست بیش از حد بزرگ است.'},413);input=JSON.parse(body);path=input.action==='complete'?'/payment-complete':'/payment-create';}
  const r=await fetch(serviceUrl(path,base),{method:'POST',headers:{authorization:'Bearer '+key,'content-type':'application/json'},body:JSON.stringify({...input,visitorId:visitor.id}),cache:'no-store',signal:AbortSignal.timeout(15000)}),result=await r.json();return json(result,r.status);
 }catch{return json({error:'دریافت نتیجه پرداخت انجام نشد؛ دوباره تلاش کن.'},503);}
}
export const GET=handle;export const POST=handle;
