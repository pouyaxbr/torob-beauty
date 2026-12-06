import {createAloReader} from '../src/lib/crawler/alo-reader.ts';
const url=process.argv[2];if(!url)throw Error('Usage: npm run crawl:inspect -- https://alo-varzesh.com/products/3455/');
try{const reader=await createAloReader();const {offer,warnings}=await reader.inspect(url);console.log(JSON.stringify({saved:false,offer,warnings},null,2));}catch(e){console.error(JSON.stringify({saved:false,error:e.message,...(e.partial?{partial:e.partial}:{})}));process.exitCode=1;}
