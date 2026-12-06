import type {Seed,Source} from './types.ts';
export const sourceHosts:Record<Source,string>={aloplay:'aloplay.io','alo-varzesh':'alo-varzesh.com',asansports:'asansports.com'};
// Deliberately bounded, reviewed entry points. No arbitrary URL is accepted from a request.
export const seeds:Seed[]=[
 ...[3455,3456,3457,3458].map((id,i)=>({id:'alo-varzesh-'+id,source:'alo-varzesh' as const,url:`https://alo-varzesh.com/products/${id}/`,venueKey:'plaz-velenjak',venueName:'تنیس پلاز',courtKey:'tennis-'+(i+1),sport:'tennis' as const})),
 {id:'aloplay-133',source:'aloplay',url:'https://aloplay.io/fa/tennis/clubs/133',venueKey:'tochal',venueName:'آکادمی تنیس توچال',courtKey:'tennis-unassigned',sport:'tennis'},
 {id:'aloplay-10968',source:'aloplay',url:'https://aloplay.io/fa/tennis/clubs/10968',venueKey:'montazeri',venueName:'آکادمی تنیس حامد منتظری',courtKey:'tennis-unassigned',sport:'tennis'},
 {id:'asansports-djgwwd',source:'asansports',url:'https://asansports.com/مجموعه-های-ورزشی/زمین-تنیس-سرپوشیده-تنیس-پلاز-(شماره-یک)تهران~djgwwd',venueKey:'plaz-velenjak',venueName:'تنیس پلاز',courtKey:'tennis-1',sport:'tennis'},
 {id:'asansports-dv0r0n',source:'asansports',url:'https://asansports.com/مجموعه-های-ورزشی/زمین-سرپوشیده-پدل-تنیس-پلاز-تهران~dv0r0n',venueKey:'plaz-velenjak',venueName:'تنیس پلاز',courtKey:'padel-1',sport:'padel'},
 {id:'asansports-n4vx9n',source:'asansports',url:'https://asansports.com/مجموعه-های-ورزشی/زمین-پدل-آقایان-مهام-تهران~n4vx9n',venueKey:'maham-ozgol',venueName:'مهام',courtKey:'padel-1',sport:'padel'},
 {id:'asansports-8ebpz8',source:'asansports',url:'https://asansports.com/مجموعه-های-ورزشی/زمین-پدل-روباز-پاس-اکباتان-(شماره-یک)-تهران~8ebpz8',venueKey:'pas-ekbatan',venueName:'پاس اکباتان',courtKey:'padel-1',sport:'padel'},
];
export function permittedUrl(url:string,source:Source,robots=false){try{const u=new URL(url);return u.protocol==='https:'&&u.hostname===sourceHosts[source]&&!u.username&&!u.password&&!u.port&&(robots?u.pathname==='/robots.txt':source==='aloplay'?/^\/fa\/(tennis|padel)\/clubs\/\d+\/?$/.test(u.pathname):source==='alo-varzesh'?/^\/products\/\d+(\/|$)/.test(u.pathname)||u.pathname==='/services'&&[...u.searchParams].every(([key,value])=>(key==='page'||/^category\[\d*\]$/.test(key)||key==='business')&&/^\d+$/.test(value)):decodeURIComponent(u.pathname).startsWith('/مجموعه-های-ورزشی/'));}catch{return false;}}
