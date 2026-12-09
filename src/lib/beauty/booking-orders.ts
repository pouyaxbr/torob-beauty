import {orderTotal,venueOrders,type Order,type OrderFilters,filterOrders} from '../booking/orders.ts';
export type BookingOrder=Order&{items:Order[]};
// A booking order owns a public number; its appointments retain internal identities for edits and reviews.
export function bookingOrders(rows:Order[]):BookingOrder[]{
 const groups=new Map<string,Order[]>();
 for(const row of rows){const key=row.bookingGroup||row.orderNumber||`${row.date}/${row.courtId}/${row.time}`;groups.set(key,[...(groups.get(key)||[]),row]);}
 return [...groups.values()].map(items=>{
  items=[...items].sort((a,b)=>(a.orderNumber||'').localeCompare(b.orderNumber||''));
  const first=items[0],active=items.filter(i=>i.orderStatus!=='cancelled'),billable=active.length?active:items;
  const number=first.bookingOrderNumber||first.orderNumber;
  const base=billable.reduce((s,i)=>s+i.price,0),extras=billable.flatMap(i=>i.extras||[]),discount=billable.reduce((s,i)=>s+(i.discount?.amount||0),0);
  const received=billable.reduce((s,i)=>s+(i.payment?.received||0),0);
  const gatewayReceived=billable.some(i=>i.payment?.gatewayReceived!==undefined) ||
    (billable.some(i=>i.source==="online") && billable.some(i=>i.source!=="online"&&i.payment))
    ?billable.reduce((total,item)=>total+(item.payment?.gatewayReceived??(item.source==='online'?item.payment?.received??0:0)),0)
    :undefined;
  return {...first,createdAt:items.flatMap(item=>item.createdAt?[item.createdAt]:[]).sort()[0],orderNumber:number,items,orderStatus:active.length?'reserved':'cancelled',courtName:items.length===1?first.courtName:`${items.length.toLocaleString('fa-IR')} خدمت`,price:base,extras,discount:discount?{...billable.find(i=>i.discount)!.discount!,amount:discount}:undefined,payment:billable.some(i=>i.payment)?{...billable.find(item=>item.payment)!.payment!,received,gatewayReceived}:undefined};
 });
}
export function filterBookingOrders(rows:BookingOrder[],filters:OrderFilters,query=''){
 return rows.filter(group=>{
  if(filters.amount&&(orderTotal(group)<filters.amount[0]||orderTotal(group)>filters.amount[1]))return false;
  return filterOrders(group.items,{...filters,amount:null},query).length>0||(String(group.orderNumber||'').toLowerCase().includes(query.trim().toLowerCase())&&filterOrders(group.items,{...filters,amount:null},'').length>0);
 });
}
export function backfillBookingOrderNumbers(data:import('../booking/demo-inventory.ts').DemoInventory){
 const refs=new Map<string,string>();
 for(const venue of data.venues){
  for(const order of bookingOrders(venueOrders(data,venue.id))){if(order.bookingGroup&&order.orderNumber)refs.set(venue.id+'/'+order.bookingGroup,order.orderNumber);}
 }
 let changed=false;
 const update=(slot:import('../booking/demo-inventory.ts').ManagedSlot,venueId:string)=>{const number=slot.bookingGroup&&refs.get(venueId+'/'+slot.bookingGroup);if(number&&slot.bookingOrderNumber!==number){changed=true;return {...slot,bookingOrderNumber:number};}return slot;};
 const schedules=Object.fromEntries(Object.entries(data.schedules).map(([key,rows])=>[key,rows.map(s=>update(s,key.split('/')[0]))]));
 const archivedOrders=data.archivedOrders?.map(o=>({...o,...update(o,o.venueId)}));return changed?{...data,schedules,archivedOrders}:data;
}
