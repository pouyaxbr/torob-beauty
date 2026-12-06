// Optional local scheduler. Keep this terminal open. Nothing runs when the computer is asleep/offline.
// Environment is loaded by npm; credentials never enter stdout or source control.
import {serviceUrl} from '../src/lib/service-url.ts';
const base=process.env.INVENTORY_SERVICE_URL,key=process.env.INVENTORY_SERVICE_KEY;
if(!base||!key)throw Error('Inventory service configuration is missing');
const interval=15*60*1000;
async function run(){try{const r=await fetch(serviceUrl(process.env.CRAWL_DOMAIN==='sport'?'/crawl':'/beauty-crawl',base),{method:'POST',headers:{authorization:`Bearer ${key}`},signal:AbortSignal.timeout(65000)});if(!r.ok)throw Error('HTTP '+r.status);const result=await r.json();console.log(new Date().toISOString(),JSON.stringify(result));}catch(e){console.error(new Date().toISOString(),e.message);}}
console.log('Beauty crawler worker: every 15 minutes, sequential runs, Ctrl+C to stop.');
for(;;){const started=Date.now();await run();await new Promise(resolve=>setTimeout(resolve,Math.max(1000,interval-(Date.now()-started))));}
