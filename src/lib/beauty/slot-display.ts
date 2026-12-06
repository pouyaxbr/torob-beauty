// A short default list of non-overlapping starts. Full availability remains authoritative.
export function suggestedStarts<T extends {time:string;duration:number}>(slots:T[]):T[]{
 const result:T[]=[];let end=-1;
 for(const slot of [...slots].sort((a,b)=>a.time.localeCompare(b.time))){const start=Number(slot.time.slice(0,2))*60+Number(slot.time.slice(3));if(start>=end){result.push(slot);end=start+slot.duration;}}
 return result;
}
