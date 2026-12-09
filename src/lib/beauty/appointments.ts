import { quoteNailExtras } from "./nail-extras.ts";
import type { Venue, Court } from "../booking/catalog.ts";
import type { DemoInventory, ManagedSlot } from "../booking/demo-inventory.ts";
import { bookingDateAllowed, slotHasStarted, todayTehran } from "../booking/calendar.ts";
import { beautySetup, beautyServiceOptions } from "./mixin.ts";

// UI adapter: keeps the existing calendar, order and payment components.
// These resource IDs represent a specialist/service pair, never a sport court.
export const beautyResourceId = (staffId: string, serviceId: string) => `beauty~${staffId}~${serviceId}`;
export function beautyResource(id: string) {
  const [prefix, staffId, serviceId, extra] = id.split("~");
  return prefix === "beauty" && staffId && serviceId && !extra ? {staffId, serviceId} : null;
}
export function beautyVenue(venue: Venue, data?:DemoInventory): Venue {
  const setup = beautySetup(venue.beauty);
  const options = beautyServiceOptions(setup.audiences || setup.audience);
  const courts: Court[] = setup.staff.flatMap(person => setup.serviceIds.filter(serviceId =>
    (setup.scheduleMode ? setup.offerings?.some(o=>o.staffId===person.id&&o.serviceId===serviceId) : setup.calendars.some(c => c.staffIds.includes(person.id) && c.serviceIds.includes(serviceId))) ||
    !!data && (Object.entries(data.schedules).some(([key,slots])=>key.split("/")[0]===venue.id&&key.split("/")[2]===beautyResourceId(person.id,serviceId)&&slots.some(s=>s.state==="reserved")) || data.archivedOrders?.some(o=>o.venueId===venue.id&&o.courtId===beautyResourceId(person.id,serviceId)))
  ).map(serviceId => ({
    id: beautyResourceId(person.id,serviceId),
    name: `${options.find(s=>s.id===serviceId)?.label || serviceId} - ${person.name}`,
    active: person.active && !setup.disabledServiceIds.includes(serviceId),
    sport: "tennis" as const, surface:"", indoor:false, priceAdjustment:0,
  })));
  return {...venue,beauty:setup,courts,calendars:[],services:[],siteSlug:venue.siteSlug || venue.id};
}
export function beautyPanelData(data: DemoInventory): DemoInventory {
  return {...data,venues:data.venues.map(v=>beautyVenue(v,data)),
    schedules:Object.fromEntries(Object.entries(data.schedules).filter(([key])=>!!beautyResource(key.split("/")[2] || ""))),
    archivedOrders:data.archivedOrders?.filter(o=>!!beautyResource(o.courtId)),
  };
}
const minute = (time: string) => Number(time.slice(0,2))*60+Number(time.slice(3));
export function beautyServiceDuration(venue: Venue, serviceId: string, fallback?: number) {
  const setup = beautySetup(venue.beauty);
  const staff = new Set(setup.staff.filter(person => person.active).map(person => person.id));
  const options = setup.scheduleMode
    ? (setup.offerings ?? []).filter(offer => offer.serviceId === serviceId && staff.has(offer.staffId)).map(offer => offer.duration)
    : setup.calendars.filter(calendar => calendar.serviceIds.includes(serviceId) && calendar.staffIds.some(id=>staff.has(id)))
        .flatMap(calendar => calendar.rows.map(row => minute(row.end) - minute(row.start)));
  const durations = options.filter(duration => duration > 0);
  if (!durations.length) return { duration: fallback };
  const duration = Math.min(...durations);
  const maxDuration = Math.max(...durations);
  return { duration, maxDuration: maxDuration > duration ? maxDuration : undefined };
}
export function beautySlots(data: DemoInventory,venue: Venue,date: string,resourceId: string,asOf=todayTehran(data.serverNow ?? Date.now())): ManagedSlot[] {
  const resource=beautyResource(resourceId);
  if(!resource)return [];
  const setup=beautySetup(venue.beauty),person=setup.staff.find(s=>s.id===resource.staffId);
  const service=beautyServiceOptions(setup.audiences || setup.audience).find(s=>s.id===resource.serviceId);
  if(!person || !service || !setup.serviceIds.includes(service.id))return [];
  const key=`${venue.id}/${date}/${resourceId}`;
  const now=data.serverNow ?? Date.now();
  // Only explicit closures and reservations survive template edits. Transient
  // occupancy in another service is recomputed; it must never become a closure.
  const stored=(data.schedules[key] || []).filter(s=>!s.busy && (s.state!=="open" || s.override));
  const result=stored.map(s=>({...s,expired:slotHasStarted(date,s.time,now)}));
  if(person.active && !setup.disabledServiceIds.includes(service.id) && bookingDateAllowed(date,venue.bookingWindowDays || 14,asOf)) {
    const day=new Date(date+"T12:00:00Z").getUTCDay();
    if(setup.scheduleMode){
      const offering=setup.offerings?.find(o=>o.staffId===person.id&&o.serviceId===service.id);
      const cadence=Math.min(...(setup.offerings||[]).filter(o=>o.staffId===person.id&&!setup.disabledServiceIds.includes(o.serviceId)&&setup.serviceIds.includes(o.serviceId)).map(o=>o.duration));
      if(offering)for(const calendar of setup.calendars.filter(c=>c.staffIds.includes(person.id)))for(const row of calendar.rows.filter(r=>r.days.includes(day))){
        for(let start=minute(row.start);start+offering.duration<=minute(row.end);start+=cadence){
          const time=String(Math.floor(start/60)).padStart(2,"0")+":"+String(start%60).padStart(2,"0");
          if(result.some(s=>s.time===time))continue;
          result.push({courtId:resourceId,courtName:`${service.label} - ${person.name}`,time,duration:offering.duration,price:offering.priceRules?.find(r=>r.days.includes(day)&&start>=minute(r.start)&&start<minute(r.end))?.price??offering.price,available:true,state:"open",calendarId:calendar.id,expired:slotHasStarted(date,time,now)});
        }
      }
    }else for(const calendar of setup.calendars.filter(c=>c.staffIds.includes(person.id)&&c.serviceIds.includes(service.id)))
      for(const row of calendar.rows.filter(r=>r.days.includes(day))) {
        const start=minute(row.start),end=minute(row.end);
        if(result.some(s=>start<minute(s.time)+s.duration&&minute(s.time)<end))continue;
        result.push({courtId:resourceId,courtName:`${service.label} - ${person.name}`,time:row.start,duration:end-start,price:row.dayPrices?.[String(day)] ?? row.price,available:true,state:"open",calendarId:calendar.id,expired:slotHasStarted(date,row.start,now)});
      }
  }
  const occupied=Object.entries(data.schedules).filter(([k])=>{
    const [owner,day,id]=k.split("/");return owner===venue.id&&day===date&&(setup.scheduleMode || id!==resourceId)&&beautyResource(id)?.staffId===person.id;
  }).flatMap(([,slots])=>slots.filter(s=>s.state==="reserved" || (setup.scheduleMode && s.state==="closed" && !s.busy)));
  return result.map(s=>s.state==="open"&&occupied.some(other=>minute(s.time)<minute(other.time)+other.duration&&minute(other.time)<minute(s.time)+s.duration)
    ? {...s,state:"closed" as const,available:false,busy:true}
    : {...s,available:s.state==="open"&&!s.expired}).sort((a,b)=>a.time.localeCompare(b.time));
}
export function nailAppointmentSlots(data: DemoInventory, venue: Venue, date: string, resourceId: string, requested: unknown) {
  const resource = beautyResource(resourceId);
  const extras = quoteNailExtras(venue.beauty?.nailExtras, resource?.serviceId ?? "", requested);
  return { extras, slots: beautySlots(data, venue, date, resourceId) };
}

export function beautyServiceUsed(data:DemoInventory,venueId:string,serviceId:string) {
  return Object.entries(data.schedules).some(([key,slots])=>key.split("/")[0]===venueId&&beautyResource(key.split("/")[2] || "")?.serviceId===serviceId&&slots.some(s=>s.state==="reserved")) ||
    data.archivedOrders?.some(o=>o.venueId===venueId&&beautyResource(o.courtId)?.serviceId===serviceId) || false;
}
