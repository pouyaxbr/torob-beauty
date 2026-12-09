import {cookies} from 'next/headers';
import {notFound} from 'next/navigation';
import {serviceUrl} from '../../lib/service-url';
import ErrorScreen from '../shared/error-screen';
import BookingSite from './booking-site';
export default async function SalonPage({slug,entryTheme}:{slug:string;entryTheme?:{source:string|null;mode:string|null}}){
 const base=process.env.INVENTORY_SERVICE_URL,key=process.env.INVENTORY_SERVICE_KEY;
 if(!base||!key)return <ErrorScreen status={503} mixin/>;
 let response:Response;try{const url=serviceUrl('/site',base);url.searchParams.set('slug',slug);response=await fetch(url,{cache:'no-store',headers:{authorization:'Bearer '+key,'x-mixin-session':(await cookies()).get('mixin_demo_session')?.value||''},signal:AbortSignal.timeout(8000)});}catch{return <ErrorScreen status={503} mixin/>;}
 if(response.status===404)notFound();
 if(!response.ok)return <ErrorScreen status={response.status===403?403:503} mixin/>;
 const initial=await response.json();return <BookingSite slug={slug} initial={initial} entryTheme={entryTheme}/>;
}
