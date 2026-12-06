import fs from 'node:fs/promises';
import {crawlBeauty,permittedBeautyUrl} from '../src/lib/beauty-crawler/runner.ts';
import {sourceLabels} from '../src/lib/beauty-crawler/model.ts';
const args=process.argv.slice(2),arg=name=>args[args.indexOf(name)+1],inspect=args.includes('--url');
const limit=args.includes('--limit')?Number(arg('--limit')):16;
if(!Number.isInteger(limit)||limit<0||limit>100)throw Error('limit must be between 0 and 100 per source');
let only;
if(inspect){const source=arg('--source'),url=arg('--url');if(!sourceLabels[source]||!permittedBeautyUrl(url,source))throw Error('Choose an approved source and its public profile URL');only=[{source,url}];}
let previous=[];try{previous=JSON.parse(await fs.readFile('work/beauty-crawl/catalog.json','utf8')).observations||[];}catch{}
const report=await crawlBeauty({previous:inspect?[]:previous,limit,budgetMs:inspect?30000:240000,only});
if(inspect){console.log(JSON.stringify(report,null,2));}else{await fs.mkdir('work/beauty-crawl',{recursive:true});await fs.writeFile('work/beauty-crawl/catalog.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({discovered:report.discovered,observations:report.observations.length,salons:report.salons.length,publishable:report.salons.filter(s=>s.publishable).length,results:report.results.reduce((a,r)=>(a[r.status]=(a[r.status]||0)+1,a),{}),output:'work/beauty-crawl/catalog.json'},null,2));}
