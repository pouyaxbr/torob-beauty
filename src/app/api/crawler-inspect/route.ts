import {createAloReader,aloProductId} from '../../../lib/crawler/alo-reader';
export const runtime='nodejs';
let lastRequest=0;
export async function POST(request:Request){
 if(process.env.NODE_ENV!=='development')return Response.json({error:'not_found'},{status:404});
 if(!request.headers.get('origin')||new URL(request.headers.get('origin')!).host!==request.headers.get('host'))return Response.json({error:'invalid_origin'},{status:403});
 const text=await request.text();if(text.length>1500)return Response.json({error:'درخواست بیش از حد بلند است.'},{status:413});
 try{const {url}=JSON.parse(text);if(typeof url!=='string'||!aloProductId(url))return Response.json({error:'لینک صفحه زمین در الو ورزش را وارد کن.'},{status:400});if(Date.now()-lastRequest<10000)return Response.json({error:'۱۰ ثانیه تا بررسی بعدی صبر کن.'},{status:429});lastRequest=Date.now();const {offer,warnings}=await (await createAloReader()).inspect(url);return Response.json({saved:false,offer,warnings},{headers:{'cache-control':'no-store'}});}catch(error){if(error&&typeof error==='object'&&'partial' in error)return Response.json({saved:false,error:'موقعیت معتبر دریافت نشد؛ این داده وارد محصول نمی‌شود.',partial:error.partial},{status:422});return Response.json({saved:false,error:'دریافت یا خواندن صفحه موفق نبود. لینک و دسترسی منبع را بررسی کن.'},{status:502});}
}
