export function robotsAllowed(text:string,path:string,agent="torobbeautydemobot"){
 const groups:{agents:string[];rules:{allow:boolean;path:string}[]}[]=[];let group:typeof groups[number]|undefined,hasRule=false;
 for(const raw of text.split(/\r?\n/)){const line=raw.split('#')[0].trim(),m=line.match(/^([^:]+):\s*(.*)$/);if(!m)continue;const key=m[1].toLowerCase(),value=m[2].trim();if(key==='user-agent'){if(!group||hasRule){group={agents:[],rules:[]};groups.push(group);hasRule=false;}group.agents.push(value.toLowerCase());}else if(group&&['allow','disallow'].includes(key)){hasRule=true;if(value)group.rules.push({allow:key==='allow',path:value});}}
 const specific=groups.filter(g=>g.agents.some(a=>a!=='*'&&agent.toLowerCase().startsWith(a))),matching=specific.length?specific:groups.filter(g=>g.agents.includes('*'));let winner:{allow:boolean;length:number}|undefined;
 for(const r of matching.flatMap(g=>g.rules)){const expression=r.path.split('*').map(p=>p.replace(/[.+?^${}()|[\]\\]/g,'\\$&')).join('.*').replace(/\\\$$/,'$');if(new RegExp('^'+expression).test(path)&&(!winner||r.path.length>winner.length||r.path.length===winner.length&&r.allow))winner={allow:r.allow,length:r.path.length};}
 return winner?.allow??true;
}
