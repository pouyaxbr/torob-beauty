import {serviceUrl} from '../src/lib/service-url.ts';
const base=process.env.INVENTORY_SERVICE_URL,key=process.env.INVENTORY_SERVICE_KEY;
if(!base||!key)throw Error('Configure INVENTORY_SERVICE_URL and INVENTORY_SERVICE_KEY');
const r=await fetch(serviceUrl('/crawl',base),{method:'POST',headers:{authorization:`Bearer ${key}`},signal:AbortSignal.timeout(65000)});
const result=await r.json();if(!r.ok)throw Error('Crawler request failed: '+r.status);console.log(JSON.stringify(result,null,2));
